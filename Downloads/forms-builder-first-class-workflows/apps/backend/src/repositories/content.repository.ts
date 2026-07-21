import { prisma } from '../lib/prisma';
import { Content, CreateContentInput, UpdateContentInput } from '../types/content.types';
import { logger } from '../utils/logger';

export class ContentRepository {
  async findAll(tenantId?: string): Promise<Content[]> {
    try {
      return await prisma.content.findMany({
        where: { 
            published: true,
            ...(tenantId ? { tenantId } : {})
        },
        include: {
          images: {
            include: { image: true },
            orderBy: { order: 'asc' }
          }
        },
        orderBy: [
          { section: 'asc' },
          { order: 'asc' }
        ]
      });
    } catch (error) {
      throw new Error('Failed to fetch content');
    }
  }

  async findById(id: string, tenantId?: string): Promise<Content | null> {
    try {
      return await prisma.content.findFirst({
        where: { 
            id,
            ...(tenantId ? { tenantId } : {})
        },
        include: {
          images: {
            include: { image: true },
            orderBy: { order: 'asc' }
          }
        }
      });
    } catch (error) {
      throw new Error('Failed to fetch content by ID');
    }
  }

  async findBySection(section: string, tenantId?: string): Promise<Content[]> {
    try {
      return await prisma.content.findMany({
        where: { 
            section, 
            published: true,
            ...(tenantId ? { tenantId } : {})
        },
        include: {
          images: {
            include: { image: true },
            orderBy: { order: 'asc' }
          }
        },
        orderBy: { order: 'asc' }
      });
    } catch (error) {
      throw new Error('Failed to fetch content by section');
    }
  }

  async findBySlug(slug: string, tenantId?: string): Promise<Content | null> {
    try {
      return await prisma.content.findFirst({
        where: { 
            slug, 
            published: true,
            ...(tenantId ? { tenantId } : {})
        },
        include: {
          images: {
            include: { image: true },
            orderBy: { order: 'asc' }
          }
        }
      });
    } catch (error) {
      throw new Error('Failed to fetch content by slug');
    }
  }

  async create(data: CreateContentInput & { published: boolean; order: number }): Promise<Content> {
    try {
      const { images, ...contentData } = data;
      return await prisma.content.create({
        data: {
          ...contentData,
          images: images ? {
            create: images.map(img => ({
              image: { connect: { id: img.imageId } },
              order: img.order
            }))
          } : undefined
        },
        include: {
          images: {
            include: { image: true },
            orderBy: { order: 'asc' }
          }
        }
      });
    } catch (error) {
        logger.error("create content error", error);
      throw new Error('Failed to create content');
    }
  }

  async update(id: string, data: UpdateContentInput, tenantId?: string): Promise<Content> {
    try {
      const { images, ...contentData } = data;
      
      // Verify ownership if tenantId provided
      if (tenantId) {
          const exists = await prisma.content.findFirst({ where: { id, tenantId }});
          if (!exists) throw new Error("Content not found or access denied");
      }

      return await prisma.content.update({
        where: { id },
        data: {
            ...contentData,
             images: images ? {
                deleteMany: {},
                create: images.map(img => ({
                    image: { connect: { id: img.imageId } },
                    order: img.order
                }))
            } : undefined
        },
        include: {
          images: {
            include: { image: true },
            orderBy: { order: 'asc' }
          }
        }
      });
    } catch (error) {
      throw new Error('Failed to update content');
    }
  }

  async delete(id: string, tenantId?: string): Promise<void> {
    try {
        // Verify ownership if tenantId provided
        if (tenantId) {
            const exists = await prisma.content.findFirst({ where: { id, tenantId }});
            if (!exists) throw new Error("Content not found or access denied");
        }

      await prisma.content.delete({
        where: { id }
      });
    } catch (error) {
      throw new Error('Failed to delete content');
    }
  }
}
