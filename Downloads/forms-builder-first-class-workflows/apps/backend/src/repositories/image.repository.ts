import { prisma } from '../lib/prisma';
import { Image } from '../types/content.types';

export class ImageRepository {
  async findAll(): Promise<Image[]> {
    try {
      return await prisma.image.findMany({
        orderBy: { uploadedAt: 'desc' }
      });
    } catch (error) {
      throw new Error('Failed to fetch images');
    }
  }

  async findById(id: string, tenantId?: string): Promise<Image | null> {
    try {
      const image = await prisma.image.findUnique({
        where: { id }
      });
      
      // Validate tenant access if tenantId is provided
      if (image && tenantId && image.tenantId !== tenantId) {
        return null; // Image exists but doesn't belong to this tenant
      }
      
      return image;
    } catch (error) {
      throw new Error('Failed to fetch image by ID');
    }
  }

  async create(data: Omit<Image, 'id' | 'uploadedAt'>): Promise<Image> {
    try {
      return await prisma.image.create({
        data
      });
    } catch (error) {
      throw new Error('Failed to create image record');
    }
  }

  async update(id: string, data: Partial<Omit<Image, 'id' | 'uploadedAt'>>): Promise<Image> {
    try {
      return await prisma.image.update({
        where: { id },
        data
      });
    } catch (error) {
      throw new Error('Failed to update image');
    }
  }

  async delete(id: string): Promise<void> {
    try {
      await prisma.image.delete({
        where: { id }
      });
    } catch (error) {
      throw new Error('Failed to delete image');
    }
  }

  async findByContentId(contentId: string): Promise<Image[]> {
    try {
      const contentImages = await prisma.contentImage.findMany({
        where: { contentId },
        include: { image: true },
        orderBy: { order: 'asc' }
      });

      return contentImages.map(ci => ci.image);
    } catch (error) {
      throw new Error('Failed to fetch images for content');
    }
  }
}
