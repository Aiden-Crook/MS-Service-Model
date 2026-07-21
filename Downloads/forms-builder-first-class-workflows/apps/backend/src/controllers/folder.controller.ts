import { Request, Response } from 'express';
import { folderService } from '../services/folder.service';
import { CreateFolderSchema, UpdateFolderSchema } from '../types/folder.types';
import { logger } from '../utils/logger';
import { AuthenticatedRequest } from '../types/auth.types';

export class FolderController {
  async createFolder(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const validation = CreateFolderSchema.safeParse(req.body);
      if (!validation.success) {
        res.status(400).json({
          error: 'Validation failed',
          details: validation.error.issues
        });
        return;
      }

      const folder = await folderService.createFolder(userId, validation.data, req.tenantId);
      res.status(201).json(folder);
    } catch (error) {
      logger.error('Create folder error:', error);
      if (error instanceof Error) {
        if (error.message.includes('Parent folder not found')) {
          res.status(400).json({ error: error.message });
          return;
        }
      }
      res.status(500).json({ error: 'Failed to create folder' });
    }
  }

  async getFolder(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const folder = await folderService.getFolderById(id, userId);
      if (!folder) {
        res.status(404).json({ error: 'Folder not found' });
        return;
      }

      res.json(folder);
    } catch (error) {
      logger.error('Get folder error:', error);
      res.status(500).json({ error: 'Failed to get folder' });
    }
  }

  async getUserFolders(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const folders = await folderService.getUserFolders(userId, req.tenantId);
      res.json(folders);
    } catch (error) {
      logger.error('Get user folders error:', error);
      res.status(500).json({ error: 'Failed to get folders' });
    }
  }

  async updateFolder(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const validation = UpdateFolderSchema.safeParse(req.body);
      if (!validation.success) {
        res.status(400).json({
          error: 'Validation failed',
          details: validation.error.issues
        });
        return;
      }

      const folder = await folderService.updateFolder(id, userId, validation.data);
      if (!folder) {
        res.status(404).json({ error: 'Folder not found or access denied' });
        return;
      }

      res.json(folder);
    } catch (error) {
      logger.error('Update folder error:', error);
      if (error instanceof Error) {
        if (error.message.includes('Parent folder not found') ||
          error.message.includes('Cannot set folder as its own parent')) {
          res.status(400).json({ error: error.message });
          return;
        }
      }
      res.status(500).json({ error: 'Failed to update folder' });
    }
  }

  async deleteFolder(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const result = await folderService.deleteFolder(id, userId);
      if (!result) {
        res.status(404).json({ error: 'Folder not found or access denied' });
        return;
      }

      res.status(204).send();
    } catch (error) {
      logger.error('Delete folder error:', error);
      if (error instanceof Error) {
        if (error.message.includes('Cannot delete folder with children')) {
          res.status(400).json({ error: error.message });
          return;
        }
      }
      res.status(500).json({ error: 'Failed to delete folder' });
    }
  }

  async moveFormToFolder(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { formId } = req.params;
      const { folderId } = req.body;
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const result = await folderService.moveFormToFolder(formId, folderId || null, userId);
      if (!result) {
        res.status(400).json({ error: 'Failed to move form' });
        return;
      }

      res.json({ success: true });
    } catch (error) {
      logger.error('Move form to folder error:', error);
      if (error instanceof Error) {
        if (error.message.includes('Folder not found')) {
          res.status(400).json({ error: error.message });
          return;
        }
      }
      res.status(500).json({ error: 'Failed to move form' });
    }
  }
}

export const folderController = new FolderController();
