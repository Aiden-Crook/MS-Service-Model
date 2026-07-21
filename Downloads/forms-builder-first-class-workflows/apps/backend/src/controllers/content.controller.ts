import { Request, Response, NextFunction } from 'express';
import { ContentService } from '../services/content.service';
import { CreateContentInput, UpdateContentInput } from '../types/content.types';
import { logger } from '../utils/logger';
import { AuthenticatedRequest } from '../types/auth.types';

export class ContentController {
  private contentService: ContentService;

  constructor() {
    this.contentService = new ContentService();
  }

  getAllContent = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenantId;
      const content = await this.contentService.getAllContent(tenantId);
      res.json({
        success: true,
        data: content,
        count: content.length
      });
    } catch (error) {
      next(error);
    }
  };

  getContentById = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const tenantId = req.tenantId;
      const content = await this.contentService.getContentById(id, tenantId);

      if (!content) {
        res.status(404).json({
          success: false,
          error: 'Content not found'
        });
        return;
      }

      res.json({
        success: true,
        data: content
      });
    } catch (error) {
      next(error);
    }
  };

  getContentBySection = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { section } = req.params;
      const tenantId = req.tenantId;
      const content = await this.contentService.getContentBySection(section, tenantId);

      res.json({
        success: true,
        data: content,
        count: content.length
      });
    } catch (error) {
      next(error);
    }
  };

  getContentBySlug = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { slug } = req.params;
      const tenantId = req.tenantId;
      const content = await this.contentService.getContentBySlug(slug, tenantId);

      if (!content) {
        res.status(404).json({
          success: false,
          error: 'Content not found'
        });
        return;
      }

      res.json({
        success: true,
        data: content
      });
    } catch (error) {
      next(error);
    }
  };

  createContent = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const contentData: CreateContentInput = req.body;
      const tenantId = req.tenantId;
      
      if (tenantId) {
          contentData.tenantId = tenantId;
      }

      const content = await this.contentService.createContent(contentData);

      res.status(201).json({
        success: true,
        data: content,
        message: 'Content created successfully'
      });
    } catch (error) {
      next(error);
    }
  };

  updateContent = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const updateData: UpdateContentInput = req.body;
      const tenantId = req.tenantId;

      if (tenantId) {
        updateData.tenantId = tenantId;
      }

      const content = await this.contentService.updateContent(id, updateData);

      res.json({
        success: true,
        data: content,
        message: 'Content updated successfully'
      });
    } catch (error) {
      next(error);
    }
  };

  deleteContent = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const tenantId = req.tenantId;
      await this.contentService.deleteContent(id, tenantId);

      res.json({
        success: true,
        message: 'Content deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  };

  attachImage = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { imageId, order = 0 } = req.body;
      const tenantId = req.tenantId;

      if (!imageId) {
        res.status(400).json({
          success: false,
          error: 'Image ID is required'
        });
        return;
      }

      await this.contentService.attachImage(id, imageId, order, tenantId);

      res.json({
        success: true,
        message: 'Image attached successfully'
      });
    } catch (error) {
      next(error);
    }
  };

  detachImage = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id, imageId } = req.params;
      const tenantId = req.tenantId;
      await this.contentService.detachImage(id, imageId, tenantId);

      res.json({
        success: true,
        message: 'Image detached successfully'
      });
    } catch (error) {
      next(error);
    }
  };

  updateImageOrder = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { imageId, order } = req.body;
      const tenantId = req.tenantId;

      if (!imageId || typeof order !== 'number') {
        res.status(400).json({
          success: false,
          error: 'Image ID and order are required'
        });
        return;
      }

      await this.contentService.updateImageOrder(id, imageId, order, tenantId);

      res.json({
        success: true,
        message: 'Image order updated successfully'
      });
    } catch (error) {
      next(error);
    }
  };
}
