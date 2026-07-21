import { ContentRepository } from '../repositories/content.repository';
import { CreateContentInput, UpdateContentInput, Content } from '../types/content.types';
import { logger } from '../utils/logger';

export class ContentService {
  private contentRepository: ContentRepository;

  constructor() {
    this.contentRepository = new ContentRepository();
  }

  async getAllContent(tenantId?: string): Promise<Content[]> {
    try {
      const content = await this.contentRepository.findAll(tenantId);
      logger.info('Fetched all published content', { count: content.length, tenantId });
      return content;
    } catch (error) {
      logger.error('Failed to get all content', { error });
      throw new Error('Failed to retrieve content.');
    }
  }

  async getContentById(id: string, tenantId?: string): Promise<Content | null> {
    try {
      const content = await this.contentRepository.findById(id, tenantId);
      if (!content) {
        throw new Error('Content not found');
      }
      logger.info('Fetched content by ID', { id });
      return content;
    } catch (error) {
      logger.error('Failed to get content by ID', { id, error });
      throw error;
    }
  }

  async getContentBySection(section: string, tenantId?: string): Promise<Content[]> {
    try {
      const content = await this.contentRepository.findBySection(section, tenantId);
      logger.info('Fetched content by section', { section, count: content.length });
      return content;
    } catch (error) {
      logger.error('Failed to get content by section', { section, error });
      throw new Error('Failed to retrieve content for section.');
    }
  }

  async getContentBySlug(slug: string, tenantId?: string): Promise<Content | null> {
    try {
      const content = await this.contentRepository.findBySlug(slug, tenantId);
      if (!content) {
        throw new Error('Content not found');
      }
      logger.info('Fetched content by slug', { slug });
      return content;
    } catch (error) {
      logger.error('Failed to get content by slug', { slug, error });
      throw error;
    }
  }

  async createContent(data: CreateContentInput): Promise<Content> {
    try {
      // Validate required fields
      if (!data.title || !data.slug || !data.section) {
        throw new Error('Title, slug, and section are required');
      }

      // Check if slug already exists
      const existingContent = await this.contentRepository.findAll(data.tenantId);
      const slugExists = existingContent.some(content => content.slug === data.slug);
      if (slugExists) {
        throw new Error('Content with this slug already exists');
      }

      const content = await this.contentRepository.create({
        ...data,
        published: data.published ?? false,
        order: data.order ?? 0
      });

      logger.info('Created new content', { id: content.id, slug: content.slug });
      return content;
    } catch (error) {
      logger.error('Failed to create content', { data, error });
      throw error;
    }
  }

  async updateContent(id: string, data: UpdateContentInput): Promise<Content> {
    try {
      const existingContent = await this.contentRepository.findById(id, data.tenantId);
      if (!existingContent) {
        throw new Error('Content not found');
      }

      // Check slug uniqueness if updating slug
      if (data.slug && data.slug !== existingContent.slug) {
        const allContent = await this.contentRepository.findAll(data.tenantId);
        const slugExists = allContent.some(content => content.slug === data.slug && content.id !== id);
        if (slugExists) {
          throw new Error('Content with this slug already exists');
        }
      }

      const updatedContent = await this.contentRepository.update(id, data, data.tenantId);
      logger.info('Updated content', { id, changes: Object.keys(data) });
      return updatedContent;
    } catch (error) {
      logger.error('Failed to update content', { id, data, error });
      throw error;
    }
  }

  async deleteContent(id: string, tenantId?: string): Promise<void> {
    try {
      const existingContent = await this.contentRepository.findById(id, tenantId);
      if (!existingContent) {
        throw new Error('Content not found');
      }

      await this.contentRepository.delete(id, tenantId);
      logger.info('Deleted content', { id, slug: existingContent.slug });
    } catch (error) {
      logger.error('Failed to delete content', { id, error });
      throw error;
    }
  }

  async attachImage(contentId: string, imageId: string, order: number = 0, tenantId?: string): Promise<void> {
    try {
      // Check if content exists
      const content = await this.contentRepository.findById(contentId, tenantId);
      if (!content) {
        throw new Error('Content not found');
      }

      // Check if image exists and belongs to the same tenant
      const imageRepo = (await import('../repositories/image.repository')).ImageRepository;
      const imageRepository = new imageRepo();
      const image = await imageRepository.findById(imageId, tenantId);
      if (!image) {
        throw new Error('Image not found or access denied');
      }

      // Check if association already exists
      const existingAssociation = await this.checkExistingAssociation(contentId, imageId);
      if (existingAssociation) {
        throw new Error('Image is already attached to this content');
      }

      // Create association
      await this.createContentImageAssociation(contentId, imageId, order);

      logger.info('Image attached to content', { contentId, imageId, order });
    } catch (error) {
      logger.error('Failed to attach image to content', { contentId, imageId, error });
      throw error;
    }
  }

  async detachImage(contentId: string, imageId: string, tenantId?: string): Promise<void> {
    try {
      // Check if content exists
      const content = await this.contentRepository.findById(contentId, tenantId);
      if (!content) {
        throw new Error('Content not found');
      }

      // Check if association exists
      const existingAssociation = await this.checkExistingAssociation(contentId, imageId);
      if (!existingAssociation) {
        throw new Error('Image is not attached to this content');
      }

      // Remove association
      await this.removeContentImageAssociation(contentId, imageId);

      logger.info('Image detached from content', { contentId, imageId });
    } catch (error) {
      logger.error('Failed to detach image from content', { contentId, imageId, error });
      throw error;
    }
  }

  async updateImageOrder(contentId: string, imageId: string, order: number, tenantId?: string): Promise<void> {
    try {
      // Check if content exists
      const content = await this.contentRepository.findById(contentId, tenantId);
      if (!content) {
        throw new Error('Content not found');
      }

      // Check if association exists
      const existingAssociation = await this.checkExistingAssociation(contentId, imageId);
      if (!existingAssociation) {
        throw new Error('Image is not attached to this content');
      }

      // Update order
      await this.updateContentImageOrder(contentId, imageId, order);

      logger.info('Image order updated', { contentId, imageId, order });
    } catch (error) {
      logger.error('Failed to update image order', { contentId, imageId, order, error });
      throw error;
    }
  }

  private async checkExistingAssociation(contentId: string, imageId: string): Promise<boolean> {
    const prisma = (await import('@prisma/client')).PrismaClient;
    const client = new prisma();
    try {
      const association = await client.contentImage.findUnique({
        where: {
          contentId_imageId: {
            contentId,
            imageId
          }
        }
      });
      return !!association;
    } finally {
      await client.$disconnect();
    }
  }

  private async createContentImageAssociation(contentId: string, imageId: string, order: number): Promise<void> {
    const prisma = (await import('@prisma/client')).PrismaClient;
    const client = new prisma();
    try {
      await client.contentImage.create({
        data: {
          contentId,
          imageId,
          order
        }
      });
    } finally {
      await client.$disconnect();
    }
  }

  private async removeContentImageAssociation(contentId: string, imageId: string): Promise<void> {
    const prisma = (await import('@prisma/client')).PrismaClient;
    const client = new prisma();
    try {
      await client.contentImage.delete({
        where: {
          contentId_imageId: {
            contentId,
            imageId
          }
        }
      });
    } finally {
      await client.$disconnect();
    }
  }

  private async updateContentImageOrder(contentId: string, imageId: string, order: number): Promise<void> {
    const prisma = (await import('@prisma/client')).PrismaClient;
    const client = new prisma();
    try {
      await client.contentImage.update({
        where: {
          contentId_imageId: {
            contentId,
            imageId
          }
        },
        data: { order }
      });
    } finally {
      await client.$disconnect();
    }
  }
}
