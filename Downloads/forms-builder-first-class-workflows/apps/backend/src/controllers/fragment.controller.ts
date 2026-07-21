import { Request, Response } from 'express';
import { FragmentService } from '../services/fragment.service';
import { CreateFragmentRequest, UpdateFragmentRequest, FragmentSearchFilters } from '../types/fragment.types';
import { AuthenticatedRequest } from '../types/auth.types';
import { logger } from '../utils/logger';

export class FragmentController {
  constructor(private fragmentService: FragmentService) {}

  async getFragmentForEmbedding(req: Request, res: Response) {
    try {
      const { id } = req.params;

      const fragment = await this.fragmentService.getFragmentById(id);

      // Check if fragment exists and is public
      if (!fragment) {
        return res.status(404).json({ error: 'Fragment not found' });
      }

      // For now, allow all fragments to be embedded (can add privacy controls later)
      res.json({
        id: fragment.id,
        name: fragment.name,
        description: fragment.description,
        schema: fragment.schema ? JSON.parse(fragment.schema) : null
      });
    } catch (error) {
      logger.error('Error fetching fragment for embedding:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async createFragment(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const data: CreateFragmentRequest = req.body;

      // Validate required fields
      if (!data.name || !data.schema) {
        return res.status(400).json({
          error: 'Missing required fields: name and schema are required'
        });
      }

      const fragment = await this.fragmentService.createFragment(userId, data);

      res.status(201).json({
        id: fragment.id,
        name: fragment.name,
        description: fragment.description,
        category: fragment.category,
        isPublic: fragment.isPublic,
        tags: fragment.tags,
        createdAt: fragment.createdAt,
        updatedAt: fragment.updatedAt,
      });
    } catch (error) {
      logger.error('Create fragment error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to create fragment'
      });
    }
  }

  async getFragment(req: AuthenticatedRequest, res: Response) {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;

      const fragment = await this.fragmentService.getFragmentById(id, userId);

      if (!fragment) {
        return res.status(404).json({ error: 'Fragment not found' });
      }

      // Parse the schema
      let schema;
      try {
        schema = JSON.parse(fragment.schema);
      } catch (error) {
        logger.error('Invalid fragment schema:', error);
        return res.status(500).json({ error: 'Invalid fragment schema' });
      }

      res.json({
        id: fragment.id,
        name: fragment.name,
        description: fragment.description,
        schema,
        category: fragment.category,
        isPublic: fragment.isPublic,
        tags: fragment.tags,
        createdAt: fragment.createdAt,
        updatedAt: fragment.updatedAt,
        userId: fragment.userId,
        authorName: fragment.user?.name,
      });
    } catch (error) {
      logger.error('Get fragment error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to get fragment'
      });
    }
  }

  async getUserFragments(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const fragments = await this.fragmentService.getUserFragments(userId);

      const response = fragments.map(fragment => {
        let schema;
        try {
          schema = JSON.parse(fragment.schema);
        } catch (error) {
          logger.error(`Invalid schema for fragment ${fragment.id}:`, error);
          schema = null;
        }

        return {
          id: fragment.id,
          name: fragment.name,
          description: fragment.description,
          schema,
          category: fragment.category,
          isPublic: fragment.isPublic,
          tags: fragment.tags,
          createdAt: fragment.createdAt,
          updatedAt: fragment.updatedAt,
        };
      });

      res.json(response);
    } catch (error) {
      logger.error('Get user fragments error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to get user fragments'
      });
    }
  }

  async getAvailableFragments(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const fragments = await this.fragmentService.getAvailableFragments(userId);

      const response = fragments.map(fragment => ({
        id: fragment.id,
        name: fragment.name,
        description: fragment.description,
        category: fragment.category,
        isPublic: fragment.isPublic,
        tags: fragment.tags,
        createdAt: fragment.createdAt,
        updatedAt: fragment.updatedAt,
        authorName: fragment.user?.name,
      }));

      res.json(response);
    } catch (error) {
      logger.error('Get available fragments error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to get available fragments'
      });
    }
  }

  async searchFragments(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const filters: FragmentSearchFilters = req.query;

      const fragments = await this.fragmentService.searchFragments(filters, userId);

      const response = fragments.map(fragment => ({
        id: fragment.id,
        name: fragment.name,
        description: fragment.description,
        category: fragment.category,
        isPublic: fragment.isPublic,
        tags: fragment.tags,
        createdAt: fragment.createdAt,
        updatedAt: fragment.updatedAt,
        authorName: fragment.user?.name,
      }));

      res.json(response);
    } catch (error) {
      logger.error('Search fragments error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to search fragments'
      });
    }
  }

  async updateFragment(req: AuthenticatedRequest, res: Response) {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const data: UpdateFragmentRequest = req.body;

      const fragment = await this.fragmentService.updateFragment(id, userId, data);

      res.json({
        id: fragment.id,
        name: fragment.name,
        description: fragment.description,
        category: fragment.category,
        isPublic: fragment.isPublic,
        tags: fragment.tags,
        updatedAt: fragment.updatedAt,
      });
    } catch (error) {
      logger.error('Update fragment error:', error);
      if (error instanceof Error && error.message.includes('Access denied')) {
        return res.status(403).json({ error: error.message });
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to update fragment'
      });
    }
  }

  async deleteFragment(req: AuthenticatedRequest, res: Response) {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const fragment = await this.fragmentService.deleteFragment(id, userId);

      res.json({
        message: 'Fragment deleted successfully',
        id: fragment.id,
        name: fragment.name,
      });
    } catch (error) {
      logger.error('Delete fragment error:', error);
      if (error instanceof Error && error.message.includes('Access denied')) {
        return res.status(403).json({ error: error.message });
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to delete fragment'
      });
    }
  }

  async duplicateFragment(req: AuthenticatedRequest, res: Response) {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { newName } = req.body;
      if (!newName) {
        return res.status(400).json({ error: 'newName is required' });
      }

      const fragment = await this.fragmentService.duplicateFragment(id, userId, newName);

      res.status(201).json({
        id: fragment.id,
        name: fragment.name,
        description: fragment.description,
        category: fragment.category,
        isPublic: fragment.isPublic,
        tags: fragment.tags,
        createdAt: fragment.createdAt,
      });
    } catch (error) {
      logger.error('Duplicate fragment error:', error);
      if (error instanceof Error && error.message.includes('Access denied')) {
        return res.status(403).json({ error: error.message });
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to duplicate fragment'
      });
    }
  }

  async publishFragment(req: AuthenticatedRequest, res: Response) {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const { isPublic } = req.body;
      if (typeof isPublic !== 'boolean') {
        return res.status(400).json({ error: 'isPublic must be a boolean' });
      }

      const fragment = await this.fragmentService.publishFragment(id, userId, isPublic);

      res.json({
        id: fragment.id,
        name: fragment.name,
        isPublic: fragment.isPublic,
        updatedAt: fragment.updatedAt,
      });
    } catch (error) {
      logger.error('Publish fragment error:', error);
      if (error instanceof Error && error.message.includes('Access denied')) {
        return res.status(403).json({ error: error.message });
      }
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to publish fragment'
      });
    }
  }

  async getCategories(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;

      const categories = await this.fragmentService.getFragmentCategories(userId);

      res.json({ categories });
    } catch (error) {
      logger.error('Get categories error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to get categories'
      });
    }
  }
}
