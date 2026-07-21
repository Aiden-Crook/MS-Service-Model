import { approvalRepository } from '../repositories/approval.repository';
import { assignmentRepository } from '../repositories/assignment.repository';
import { FormRepository } from '../repositories/form.repository';
import { CreateApprovalDTO, UpdateApprovalStatusDTO, CreateAssignmentDTO } from '../types/approval.types';
import * as crypto from 'crypto';
import { workflowService } from './workflow.service';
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

    // If rejected, mark submission as rejected
    if (data.status === 'REJECTED') {
      await formRepository.updateSubmissionStatus(approval.submissionId, 'REJECTED');
    }
    
    // If approved, mark submission as approved
    if (data.status === 'APPROVED') {
      await formRepository.updateSubmissionStatus(approval.submissionId, 'APPROVED');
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
