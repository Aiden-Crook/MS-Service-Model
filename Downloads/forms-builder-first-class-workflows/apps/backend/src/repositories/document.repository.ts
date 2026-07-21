import { prisma } from '../lib/prisma';
import { Document } from '../types/content.types';

export class DocumentRepository {
  async findAll(tenantId?: string): Promise<Document[]> {
    try {
      const where = tenantId ? { tenantId } : {};
      return await prisma.document.findMany({
        where,
        orderBy: { uploadedAt: 'desc' },
        include: { user: { select: { name: true, email: true } } }
      });
    } catch (error) {
      throw new Error('Failed to fetch documents');
    }
  }

  async findById(id: string): Promise<Document | null> {
    try {
      return await prisma.document.findUnique({
        where: { id },
        include: { user: { select: { name: true, email: true } } }
      });
    } catch (error) {
      throw new Error('Failed to fetch document by ID');
    }
  }

  async findByUrl(url: string): Promise<Document | null> {
    try {
      return await prisma.document.findFirst({
        where: { url },
        orderBy: { uploadedAt: 'desc' }
      });
    } catch (error) {
      throw new Error('Failed to fetch document by URL');
    }
  }

  async create(data: Omit<Document, 'id' | 'uploadedAt'>): Promise<Document> {
    try {
      return await prisma.document.create({
        data
      });
    } catch (error: any) {
      throw new Error(`Failed to create document record: ${error.message}`);
    }
  }

  async delete(id: string): Promise<void> {
    try {
      await prisma.document.delete({
        where: { id }
      });
    } catch (error) {
      throw new Error('Failed to delete document');
    }
  }

  async getStorageUsageByTenant(tenantId: string): Promise<number> {
    try {
      const result = await prisma.document.aggregate({
        where: { tenantId },
        _sum: {
          size: true
        }
      });
      return result._sum.size || 0;
    } catch (error) {
      throw new Error('Failed to get storage usage');
    }
  }
}
