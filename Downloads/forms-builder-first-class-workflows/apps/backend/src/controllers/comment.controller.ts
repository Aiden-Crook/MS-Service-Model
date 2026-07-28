import { Response, NextFunction } from 'express';
import { CommentService } from '../services/comment.service';
import { AuthenticatedRequest } from '../types/auth.types';
import { verifyFormMemberAccess, verifyFormManageAccess } from '../utils/form-access.util';

export class CommentController {
  static async getComments(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const formId = req.params.id;
      const access = await verifyFormMemberAccess(req, formId);
      if (!access.allowed) {
        res.status(access.status).json({ error: access.error });
        return;
      }
      const comments = await CommentService.getComments(formId);
      res.json(comments);
    } catch (error) {
      next(error);
    }
  }

  static async createComment(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const formId = req.params.id;
      const access = await verifyFormMemberAccess(req, formId);
      if (!access.allowed) {
        res.status(access.status).json({ error: access.error });
        return;
      }
      const { content, position, elementId } = req.body;
      if (!content || typeof content !== 'string') {
        res.status(400).json({ error: 'content is required' });
        return;
      }
      const comment = await CommentService.createComment(formId, req.user!.userId, { content, position, elementId });
      res.status(201).json(comment);
    } catch (error) {
      next(error);
    }
  }

  static async addReply(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const formId = req.params.id;
      const { commentId } = req.params;
      const access = await verifyFormMemberAccess(req, formId);
      if (!access.allowed) {
        res.status(access.status).json({ error: access.error });
        return;
      }
      const { content } = req.body;
      if (!content || typeof content !== 'string') {
        res.status(400).json({ error: 'content is required' });
        return;
      }
      const comment = await CommentService.addReply(formId, commentId, req.user!.userId, content);
      res.status(201).json(comment);
    } catch (error) {
      next(error);
    }
  }

  static async toggleResolve(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const formId = req.params.id;
      const { commentId } = req.params;
      const access = await verifyFormMemberAccess(req, formId);
      if (!access.allowed) {
        res.status(access.status).json({ error: access.error });
        return;
      }
      const comment = await CommentService.toggleResolve(formId, commentId);
      res.json(comment);
    } catch (error) {
      next(error);
    }
  }

  static async deleteComment(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const formId = req.params.id;
      const { commentId } = req.params;
      const access = await verifyFormMemberAccess(req, formId);
      if (!access.allowed) {
        res.status(access.status).json({ error: access.error });
        return;
      }
      // Anyone on the form's tenant can comment, but only the comment's own author or a
      // tenant admin/owner/form owner can delete someone else's comment.
      const manageAccess = await verifyFormManageAccess(req, formId);
      await CommentService.deleteComment(formId, commentId, req.user!.userId, manageAccess.allowed);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}
