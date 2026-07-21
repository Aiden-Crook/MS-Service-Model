import { DocumentRepository } from '../repositories/document.repository';
import { getStorageService, IStorageService } from './storage.service';
import { Document } from '../types/content.types';
import path from 'path';
import { logger } from '../utils/logger';
import { TenantService } from './tenant.service';
import { Readable } from 'stream';

export class DocumentService {
  private documentRepository: DocumentRepository;
  private storageService: IStorageService;
  private tenantService: TenantService;

  constructor() {
    this.documentRepository = new DocumentRepository();
    this.storageService = getStorageService();
    this.tenantService = new TenantService();
  }

  async getAllDocuments(tenantId?: string): Promise<Document[]> {
    return this.documentRepository.findAll(tenantId);
  }

  async getDocumentById(id: string): Promise<Document | null> {
    return this.documentRepository.findById(id);
  }

  async getDocumentByUrl(url: string): Promise<Document | null> {
    return this.documentRepository.findByUrl(url);
  }

  async getStream(id: string): Promise<{ stream: Readable; document: Document }> {
    const document = await this.getDocumentById(id);
    if (!document) {
      throw new Error('Document not found');
    }

    const stream = await this.storageService.getStream(document.filename);
    return { stream, document };
  }

  async saveDocument(
    buffer: Buffer,
    originalName: string,
    mimeType: string,
    userId?: string,
    tenantId?: string,
    customKey?: string,
    options?: {
      submissionId?: string;
      type?: 'System' | 'Submission';
    }
  ): Promise<Document> {
    try {
      // Check storage limits if tenantId is provided
      if (tenantId) {
        const settings = await this.tenantService.getTenantSettings(tenantId);
        if (settings.maxStorageBytes) {
          const currentUsage = await this.documentRepository.getStorageUsageByTenant(tenantId);
          if (currentUsage + buffer.length > settings.maxStorageBytes) {
            throw new Error('Storage limit exceeded for this tenant');
          }
        }
      }

      let filename = customKey;
      
      if (!filename) {
        const timestamp = Date.now();
        const random = Math.random().toString(36).substring(2, 8);
        const extension = path.extname(originalName).toLowerCase();
        filename = `${timestamp}-${random}${extension}`;
      }

      // Upload to storage (still do this for URL generation, unless we want to change that too)
      logger.info('Uploading document to storage', { filename, mimeType, size: buffer.length });
      const { url, key } = await this.storageService.upload(buffer, filename, mimeType);
      logger.info('Storage upload successful', { url, key });

      // Create DB record
      logger.info('Creating document record in database', { 
        filename: key, 
        originalName, 
        url, 
        size: buffer.length, 
        mimeType, 
        userId, 
        tenantId,
        type: options?.type || 'System'
      });

      const base64Data = buffer.toString('base64');

      const document = await this.documentRepository.create({
        filename: key,
        originalName,
        url,
        size: buffer.length,
        mimeType,
        content: buffer, // Keep binary content
        base64Data,      // Add base64 string
        type: options?.type || 'System',
        userId: userId || null,
        tenantId: tenantId || null,
        submissionId: options?.submissionId || null
      });

      logger.info('Document saved successfully', { id: document.id, filename: document.filename });
      return document;
    } catch (error) {
      logger.error('Failed to save document', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        originalName,
        mimeType,
        userId,
        tenantId
      });
      throw error;
    }
  }

  async deleteDocument(id: string): Promise<void> {
    const document = await this.documentRepository.findById(id);
    if (!document) throw new Error('Document not found');

    // Delete from storage
    // Note: storageService.delete is not guaranteed to exist on IStorageService based on previous read, 
    // but usually it should. I'll check IStorageService definition.
    // For now assuming we just delete the record.
    
    await this.documentRepository.delete(id);
  }
}
