import { approvalRepository } from '../repositories/approval.repository';
import { assignmentRepository } from '../repositories/assignment.repository';
import { FormRepository } from '../repositories/form.repository';
import { CreateApprovalDTO, UpdateApprovalStatusDTO, CreateAssignmentDTO } from '../types/approval.types';
import * as crypto from 'crypto';
import { workflowService } from './workflow.service';
import { formService } from './form.service';
import { prisma } from '../lib/prisma';
import { logger } from '../utils/logger';

const formRepository = new FormRepository();

export class ApprovalService {
  async startApproval(data: CreateApprovalDTO) {
    // Check if we need to generate an anonymous token (if assignedTo is an email)
    if (data.assignedTo && data.assignedTo.includes('@')) {
      data.token = crypto.randomBytes(32).toString('hex');
      // Set expiration to 7 days from now
      const expires = new Date();
      expires.setDate(expires.getDate() + 7);
      data.tokenExpires = expires;
      
      // In a real app, we would send the email here
      logger.info(`[MOCK EMAIL] To: ${data.assignedTo}`);
      logger.info(`[MOCK EMAIL] Subject: Approval Required`);
      logger.info(`[MOCK EMAIL] Link: ${process.env.FRONTEND_URL || 'http://192.168.68.100:3000'}/approve/${data.token}`);
    }

    // Create the approval record
    const approval = await approvalRepository.create(data);

    // Update submission status to PENDING_APPROVAL
    await formRepository.updateSubmissionStatus(data.submissionId, 'PENDING_APPROVAL');

    return approval;
  }

  async getApprovalByToken(token: string) {
    const approval = await approvalRepository.findByToken(token);
    
    if (!approval) {
      return null;
    }
    
    // Check expiration
    if (approval.tokenExpires && new Date() > approval.tokenExpires) {
      throw new Error('Approval link has expired');
    }
    
    // Check if already processed
    if (approval.status !== 'PENDING') {
      // We might still want to return it to show the status, but maybe warn?
      // For now just return it
    }
    
    return approval;
  }


  async updateApprovalStatus(id: string, data: UpdateApprovalStatusDTO) {
    const approval = await approvalRepository.updateStatus(id, data);

    // Merge any field edits the reviewer made on their scoped page(s) (e.g. an
    // "Outcome" field) into the submission before the workflow resumes, so
    // downstream condition nodes see the reviewer's actual decision.
    if (data.data && Object.keys(data.data).length > 0) {
      await formRepository.updateSubmissionData(approval.submissionId, data.data);
    }

    // If rejected, mark submission as rejected
    if (data.status === 'REJECTED') {
      await formRepository.updateSubmissionStatus(approval.submissionId, 'REJECTED');
    }

    // If approved, mark submission as approved
    if (data.status === 'APPROVED') {
      await formRepository.updateSubmissionStatus(approval.submissionId, 'APPROVED');
    }

    if (data.status === 'RETURNED') {
      if (data.returnToStepId === 'submitter') {
        // Pause here. The submission stays parked until the original submitter revises
        // and resubmits, at which point resubmission re-triggers this same step.
        await formRepository.updateSubmissionStatus(approval.submissionId, 'NEEDS_REVISION');
        await workflowService.markExecutionAwaitingRevision(approval.submissionId, data.comments);
        const submission = await formRepository.findSubmissionById(approval.submissionId);
        await formService.returnSubmissionForRevision(approval.submissionId, submission?.guestEmail);
      } else if (data.returnToStepId) {
        logger.info(`[ApprovalService] Rewinding submission ${approval.submissionId} back to step ${data.returnToStepId}`);
        await workflowService.rewindWorkflow(approval.submissionId, data.returnToStepId, data.comments)
          .catch(err => logger.error('Failed to rewind workflow:', err));
      }
      // 'RETURNED' has its own control flow above; skip the normal APPROVED/REJECTED resume path.
      await this.triggerApprovalWorkflows(approval, data.status);
      return approval;
    }

    // Resume waiting workflows
    // We look for ANY waiting execution for this submission.
    // Logic: The workflow is paused at a "wait_for_approval" step (or similar),
    // while the approval was created at an earlier "approval_request" step.
    // So we cannot match currentStepId === approval.stepId.
    const execution = await prisma.workflowExecution.findFirst({
        where: {
            submissionId: approval.submissionId,
            status: 'WAITING'
        }
    });

    if (execution) {
        logger.info(`[ApprovalService] Resuming workflow execution ${execution.id}`);
        // Run in background but handle errors
        workflowService.resumeWorkflow(execution.id, data.status as 'APPROVED' | 'REJECTED', data.comments)
            .catch(err => logger.error('Failed to resume workflow:', err));
    }

    // Trigger Workflows
    await this.triggerApprovalWorkflows(approval, data.status);

    return approval;
  }

  async getReturnTargets(submissionId: string, currentStepId?: string) {
    const allowedReturnTargets = currentStepId
      ? await this.findAllowedReturnTargets(submissionId, currentStepId)
      : undefined;
    return await approvalRepository.findReturnTargets(submissionId, allowedReturnTargets);
  }

  private async findAllowedReturnTargets(submissionId: string, stepId: string): Promise<string[] | undefined> {
    const submission = await formRepository.findSubmissionById(submissionId);
    if (!submission) return undefined;

    const form = await formRepository.findById(submission.formId);
    const schema = form?.schema as any;
    if (!schema?.workflows) return undefined;

    const findAction = (actions: any[]): any => {
      for (const action of actions || []) {
        if (action.id === stepId) return action;
        const inChildren = findAction(action.children || []);
        if (inChildren) return inChildren;
        const inElse = findAction(action.elseChildren || []);
        if (inElse) return inElse;
      }
      return undefined;
    };

    for (const workflow of schema.workflows) {
      const action = findAction(workflow.actions || []);
      if (action?.config?.allowedReturnTargets) {
        return action.config.allowedReturnTargets;
      }
    }
    return undefined;
  }

  private async triggerApprovalWorkflows(approval: any, status: string) {
    try {
      // 1. Get Submission and Form
      const submission = await formRepository.findSubmissionById(approval.submissionId);
      if (!submission) return;

      const form = await formRepository.findById(submission.formId);
      if (!form) return;

      // 2. Determine Trigger Type
      // Map status 'APPROVED' -> 'on_approve' or 'REJECTED' -> 'on_reject'
      // We pass 'approval_event' as the eventType, and let WorkflowService match specific triggers
      const eventContext = {
          status,
          stepName: approval.stepName,
          stepId: approval.stepId,
          approvalId: approval.id,
          comments: approval.comments
      };

      // 3. Execute Workflows via WorkflowService
      // This ensures state is externalized (WorkflowExecution table) and logs are created
      await workflowService.dispatchWorkflow(submission.id, 'approval_event', eventContext);

    } catch (error) {
      logger.error('Error triggering approval workflows:', error);
    }
  }

  async getApprovalsByAssignee(assignee: string, email?: string) {
    return await approvalRepository.findByAssignee(assignee, email);
  }

  async getApprovalsBySubmission(submissionId: string) {
    return await approvalRepository.findBySubmissionId(submissionId);
  }

  async createAssignment(data: CreateAssignmentDTO) {
    return await assignmentRepository.create(data);
  }

  async getAssignmentsByAssignee(assignee: string) {
    return await assignmentRepository.findByAssignee(assignee);
  }

  async getAssignmentById(id: string) {
    return await assignmentRepository.findById(id);
  }

  async updateAssignmentStatus(id: string, status: string) {
    return await assignmentRepository.updateStatus(id, status);
  }
}

export const approvalService = new ApprovalService();
