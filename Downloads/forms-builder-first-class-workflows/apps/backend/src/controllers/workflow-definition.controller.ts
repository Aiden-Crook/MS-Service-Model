import { Request, Response, NextFunction } from 'express';
import { WorkflowDefinitionService } from '../services/workflow-definition.service';
import { workflowService as executionService } from '../services/workflow.service';
import { AuthenticatedRequest } from '../types/auth.types';

const definitionService = new WorkflowDefinitionService();

export class WorkflowDefinitionController {
  
  async create(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }
      const { name, description, triggerType, triggerConfig, steps, tenantId } = req.body;

      const workflow = await definitionService.create({
        name,
        description,
        triggerType,
        triggerConfig,
        steps,
        userId: req.user.userId,
        role: req.user.role,
        tenantId: tenantId || req.tenantId // Use header tenantId if not in body
      });

      res.status(201).json(workflow);
    } catch (error) {
      next(error);
    }
  }

  async update(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }
      const { id } = req.params;
      const data = req.body;

      const workflow = await definitionService.update(id, data, req.user.userId, req.user.role);
      res.json(workflow);
    } catch (error) {
      next(error);
    }
  }

  async delete(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }
      const { id } = req.params;

      await definitionService.delete(id, req.user.userId, req.user.role);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }

  async get(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }
      const { id } = req.params;

      const workflow = await definitionService.get(id, req.user.userId, req.user.role);
      res.json(workflow);
    } catch (error) {
      next(error);
    }
  }

  async list(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }
      const tenantId = (req.query.tenantId as string) || req.tenantId;

      const workflows = await definitionService.list(req.user.userId, req.user.role, tenantId);
      res.json(workflows);
    } catch (error) {
      next(error);
    }
  }

  async execute(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'User not authenticated' });
        return;
      }
      const { id } = req.params;
      const { data } = req.body;

      // Verify access
      await definitionService.get(id, req.user.userId, req.user.role);

      const result = await executionService.executeStandaloneWorkflow(
          id, 
          data || {}, 
          'manual', 
          { 
              userId: req.user.userId,
              triggeredBy: req.user.email
          }
      );

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
}
