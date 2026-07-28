import { Request, Response } from 'express';
import { workflowService } from '../services/workflow.service';
import { emailService } from '../services/email.service';
import { formRepository } from '../repositories/form.repository';
import { logger } from '../utils/logger';
import path from 'path';
import fs from 'fs';
import { prisma } from '../lib/prisma';
import { AuthenticatedRequest } from '../types/auth.types';

export class WorkflowController {
  async handleApprovalDecision(req: Request, res: Response): Promise<void> {
    try {
        const { token } = req.params;
        const { status, comment } = req.body; // status: 'APPROVED' | 'REJECTED'

        if (!['APPROVED', 'REJECTED'].includes(status)) {
            res.status(400).json({ error: 'Invalid status' });
            return;
        }

        const approval = await prisma.approval.findUnique({
            where: { token },
            include: { submission: true }
        });

        if (!approval) {
            res.status(404).json({ error: 'Approval request not found' });
            return;
        }

        if (approval.status !== 'PENDING') {
            res.status(400).json({ error: 'This request has already been processed' });
            return;
        }

        // Update Approval
        await prisma.approval.update({
            where: { id: approval.id },
            data: {
                status,
                comments: comment,
                reviewedAt: new Date(),
                reviewedBy: 'Anonymous (Token)' // Could link to user if authenticated
            }
        });

        // The Approval record was stamped with the id of the execution that created it
        // (see handleApprovalRequest) — we rely on that directly rather than matching
        // currentStepId, since the actual pause happens at a separate, later node
        // (wait_for_approval), whose action id is never the same as this approval's stepId.
        const metadata = approval.metadata
            ? (typeof approval.metadata === 'string' ? JSON.parse(approval.metadata) : approval.metadata)
            : null;

        const execution = metadata?.executionId
            ? await prisma.workflowExecution.findUnique({
                where: { id: metadata.executionId },
                include: { submission: true }
              })
            : null;

        if (execution && execution.status === 'WAITING') {
            // Resume Workflow
            // Run in background so we don't block response?
            // Better to await so we can return error if it fails immediately.
            await workflowService.resumeWorkflow(execution.id, status as 'APPROVED' | 'REJECTED', comment);
        }

        // Page-level approval gates configured for async wait don't have the submitter actively
        // polling, so email them directly with the outcome instead.
        try {
            if (execution?.submission) {
                const { isPageApproval, waitMode } = await workflowService.getWaitModeForPausedAction(
                    execution.workflowId,
                    execution.currentStepId,
                    execution.submission
                );

                if (isPageApproval && waitMode === 'async' && execution.submission.guestEmail && execution.submission.magicLinkToken) {
                    const form = await formRepository.findById(execution.submission.formId);
                    const formTitle = form?.title || 'Untitled Form';

                    if (status === 'APPROVED') {
                        const resumeLink = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/forms/${execution.submission.formId}?token=${execution.submission.magicLinkToken}`;
                        await emailService.sendMagicLink(execution.submission.guestEmail, formTitle, resumeLink);
                    } else {
                        const html = `
                          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                            <h2>Your submission was not approved</h2>
                            <p>Your progress on <strong>${formTitle}</strong> was reviewed and not approved${comment ? `: "${comment}"` : '.'}</p>
                          </div>
                        `;
                        await emailService.sendEmail(execution.submission.guestEmail, `Update on your submission: ${formTitle}`, html);
                    }
                }
            }
        } catch (e) {
            logger.error('[WorkflowController] Failed to send page approval follow-up email', e);
        }

        res.json({ success: true, message: `Request ${status.toLowerCase()} successfully` });

    } catch (error) {
        logger.error('Error processing approval:', error);
        res.status(500).json({ error: 'Failed to process approval', details: error instanceof Error ? error.message : 'Unknown error' });
    }
  }

  async executeAction(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { action, data, submissionId } = req.body;

      if (!action || !data) {
        res.status(400).json({ error: 'Action and data are required' });
        return;
      }

      // Mock submission entity if only ID provided or create minimal context
      // The workflow service mostly uses submission for logging or resolving formId if needed.
      // executeAction mainly uses 'data'.
      const submission = {
        id: submissionId || 'temp-execution',
        data: typeof data === 'string' ? data : JSON.stringify(data),
        formId: 'unknown', // Might need to pass formId if available
      } as any;

      await workflowService.executeAction(action, data, submission);
      
      res.status(200).json({ success: true });
    } catch (error) {
      logger.error('Error executing workflow action:', error);
      res.status(500).json({ error: 'Failed to execute action', details: error instanceof Error ? error.message : 'Unknown error' });
    }
  }

  async testWorkflow(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { actions, data, schema } = req.body;
      
      if (!actions || !Array.isArray(actions) || !data) {
        res.status(400).json({ error: 'Actions array and data object are required' });
        return;
      }

      // Create a dummy submission object for logging. isTest must be set: action handlers
      // (e.g. Salesforce - see "force sandbox environment" below) key off submission.isTest
      // to avoid running real actions against real production external systems using this
      // fabricated test data. Without it, the "Test Workflow" button silently executes for
      // real - e.g. against a live Salesforce org - instead of the sandbox it's meant to use.
      const submission = {
        id: 'test-execution-' + Date.now(),
        data: typeof data === 'string' ? data : JSON.stringify(data),
        formId: 'test-form',
        isTest: true
      } as any;

      const logs: any[] = [];
      const logCallback = (entry: any) => logs.push(entry);

      const context = await workflowService.executeActions(actions, data, submission, schema, logCallback);
      
      res.json({
        success: true,
        logs,
        context
      });

    } catch (error) {
      logger.error('Error testing workflow:', error);
      res.status(500).json({ error: 'Failed to test workflow', details: error instanceof Error ? error.message : 'Unknown error' });
    }
  }

  async getExecutions(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const { submissionId } = req.params;
      const executions = await workflowService.getExecutions(submissionId);
      
      // Parse logs and generatedFiles back to objects
      const parsedExecutions = executions.map(ex => ({
        ...ex,
        logs: typeof ex.logs === 'string' ? JSON.parse(ex.logs) : ex.logs,
        generatedFiles: typeof ex.generatedFiles === 'string' ? JSON.parse(ex.generatedFiles) : ex.generatedFiles,
        context: ex.context && typeof ex.context === 'string' ? JSON.parse(ex.context) : ex.context
      }));

      res.json(parsedExecutions);
    } catch (error) {
      logger.error('Error fetching workflow executions:', error);
      res.status(500).json({ error: 'Failed to fetch executions' });
    }
  }

  async downloadFile(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const { filename } = req.params;
      
      // Security check: prevent directory traversal
      const safeFilename = path.basename(filename);
      const filePath = path.join(process.cwd(), 'uploads', safeFilename);
      
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: 'File not found' });
        return;
      }
      
      res.download(filePath, safeFilename);
    } catch (error) {
      logger.error('Error downloading file:', error);
      res.status(500).json({ error: 'Failed to download file' });
    }
  }

  async retryExecution(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const { id } = req.params;
      await workflowService.retryExecution(id);
      res.json({ success: true, message: 'Workflow execution queued for retry' });
    } catch (error) {
      logger.error('Error retrying execution:', error);
      res.status(500).json({ error: 'Failed to retry execution', details: error instanceof Error ? error.message : 'Unknown error' });
    }
  }

  async cancelExecution(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const { id } = req.params;
      await workflowService.cancelExecution(id);
      res.json({ success: true, message: 'Workflow execution cancelled' });
    } catch (error) {
      logger.error('Error cancelling execution:', error);
      res.status(500).json({ error: 'Failed to cancel execution', details: error instanceof Error ? error.message : 'Unknown error' });
    }
  }
}

export const workflowController = new WorkflowController();
