import { Request, Response, NextFunction } from 'express';
import { approvalService } from '../services/approval.service';
import { CreateApprovalDTO, CreateAssignmentDTO } from '../types/approval.types';
import { AuthenticatedRequest } from '../types/auth.types';

export class ApprovalController {
  async startApproval(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { submissionId, stepName, assignee, workflowActionId } = req.body;

      const approvalData: CreateApprovalDTO = {
        submissionId,
        stepName,
        stepId: workflowActionId, // Mapping workflowActionId to stepId
        assignedTo: assignee
      };

      const result = await approvalService.startApproval(approvalData);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  }

  async getPublicApproval(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { token } = req.params;
      const approval = await approvalService.getApprovalByToken(token);

      if (!approval) {
        res.status(404).json({ error: 'Approval request not found or expired' });
        return;
      }

      res.json(approval);
    } catch (error) {
      next(error);
    }
  }

  async submitPublicApproval(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { token } = req.params;
      const { status, comments, data } = req.body;

      // Verify token again
      const approval = await approvalService.getApprovalByToken(token);
      if (!approval) {
        res.status(404).json({ error: 'Approval request not found or expired' });
        return;
      }

      if (approval.status !== 'PENDING') {
        res.status(400).json({ error: 'This request has already been processed' });
        return;
      }

      const result = await approvalService.updateApprovalStatus(approval.id, {
        status,
        comments,
        data,
        reviewedBy: approval.assignedTo || 'Anonymous Approver'
      });

      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  async updateStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { status, comments, returnToStepId } = req.body;
      // In a real app, reviewedBy would come from the authenticated user (req.user)
      const reviewedBy = req.user?.userId || 'system';

      if (status === 'RETURNED' && !returnToStepId) {
        res.status(400).json({ error: 'returnToStepId is required when returning a submission' });
        return;
      }

      const result = await approvalService.updateApprovalStatus(id, {
        status,
        reviewedBy,
        comments,
        returnToStepId
      });
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  async getReturnTargets(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { submissionId } = req.params;
      const { currentStepId } = req.query;
      const targets = await approvalService.getReturnTargets(submissionId, currentStepId as string | undefined);
      res.json(targets);
    } catch (error) {
      next(error);
    }
  }

  async getMyApprovals(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      // In a real app, user ID comes from auth token
      // For now, we might accept it as a query param or header if not fully auth'd
      const userId = req.user?.userId || req.query.userId;
      const email = req.user?.email;

      if (!userId) {
        res.status(400).json({ error: 'User ID required' });
        return;
      }

      const results = await approvalService.getApprovalsByAssignee(userId as string, email);
      res.json(results);
    } catch (error) {
      next(error);
    }
  }

  async createAssignment(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data: CreateAssignmentDTO = req.body;
      const result = await approvalService.createAssignment(data);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  }

  async getMyAssignments(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.userId || req.query.userId as string;

      if (!userId) {
        res.status(400).json({ error: 'User ID required' });
        return;
      }

      const results = await approvalService.getAssignmentsByAssignee(userId);
      res.json(results);
    } catch (error) {
      next(error);
    }
  }

  async getAssignment(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const result = await approvalService.getAssignmentById(id);

      if (!result) {
        res.status(404).json({ error: 'Assignment not found' });
        return;
      }

      res.json(result);
    } catch (error) {
      next(error);
    }
  }
}

export const approvalController = new ApprovalController();
