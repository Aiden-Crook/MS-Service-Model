import fs from 'fs/promises';
import { ImageRepository } from '../repositories/image.repository';
import { Image } from '../types/content.types';
import { logger } from '../utils/logger';
import sharp from 'sharp';
import path from 'path';
import { getStorageService, IStorageService } from './storage.service';
import { DocumentService } from './document.service';

export class ImageService {
  private imageRepository: ImageRepository;
  private storageService: IStorageService;
  private documentService: DocumentService;

  constructor() {
    this.imageRepository = new ImageRepository();
    this.storageService = getStorageService();
    this.documentService = new DocumentService();
  }

  async getAllImages(): Promise<Image[]> {
    try {
      const images = await this.imageRepository.findAll();
      logger.info('Fetched all images', { count: images.length });
      return images;
    } catch (error) {
      logger.error('Failed to get all images', { error });
      throw new Error('Failed to retrieve images.');
    }
  }

  async getImageById(id: string): Promise<Image | null> {
    try {
      const image = await this.imageRepository.findById(id);
      if (!image) {
        throw new Error('Image not found');
      }
      logger.info('Fetched image by ID', { id });
      return image;
    } catch (error) {
      logger.error('Failed to get image by ID', { id, error });
      throw error;
    }
  }

  async processAndSaveImage(
    buffer: Buffer,
    originalName: string,
    mimeType: string,
    userId?: string,
    tenantId?: string,
    options?: {
      submissionId?: string;
      type?: 'System' | 'Submission';
    }
  ): Promise<{ image: Image; filePath: string }> {
    try {
      // Generate unique filename
      const timestamp = Date.now();
      const random = Math.random().toString(36).substring(2, 8);
      const extension = path.extname(originalName).toLowerCase();
      const filename = `${timestamp}-${random}${extension}`;

      // Get image metadata and resize if needed
      let processedBuffer = buffer;
      let width: number | null = null;
      let height: number | null = null;
      let finalMimeType = mimeType;

      if (mimeType.startsWith('image/')) {
        const metadata = await sharp(buffer).metadata();
        const maxWidth = 1920;
        const maxHeight = 1080;

        if (metadata.width && metadata.height && (metadata.width > maxWidth || metadata.height > maxHeight)) {
          processedBuffer = await sharp(buffer)
            .resize(maxWidth, maxHeight, {
              fit: 'inside',
              withoutEnlargement: true
            })
            .jpeg({ quality: 85 })
            .toBuffer();
          finalMimeType = 'image/jpeg';
        }

        const finalMetadata = await sharp(processedBuffer).metadata();
        width = finalMetadata.width || null;
        height = finalMetadata.height || null;
      }

      // Save file using DocumentService to ensure it's tracked in documents table
      const document = await this.documentService.saveDocument(
        processedBuffer,
        originalName,
        finalMimeType,
        userId,
        tenantId,
        filename,
        options
      );

      const { url, filename: key } = document;

      // Create database record
      const imageData = {
        filename: key, // Store key as filename
        originalName,
        url,
        width: width,
        height: height,
        size: processedBuffer.length,
        mimeType: finalMimeType,
        alt: originalName,
        tenantId: tenantId || null
      };

      const image = await this.imageRepository.create(imageData);

      logger.info('Processed and saved image', {
        id: image.id,
        filename: key,
        originalSize: buffer.length,
        processedSize: processedBuffer.length
      });

      return { image, filePath: url };
    } catch (error) {
      logger.error('Failed to process and save image', { originalName, error });
      throw new Error('Failed to process image.');
    }
  }

  async deleteImage(id: string): Promise<void> {
    try {
      const image = await this.imageRepository.findById(id);
      if (!image) {
        throw new Error('Image not found');
      }

      // Delete file from storage
      try {
        await this.storageService.delete(image.filename);
      } catch (fileError) {
        logger.warn('Failed to delete image file from storage', { key: image.filename, error: fileError });
      }

      // Delete from database
      await this.imageRepository.delete(id);
      logger.info('Deleted image', { id, filename: image.filename });
    } catch (error) {
      logger.error('Failed to delete image', { id, error });
      throw error;
    }
  }

  async getImagesByContentId(contentId: string): Promise<Image[]> {
    try {
      const images = await this.imageRepository.findByContentId(contentId);
      logger.info('Fetched images for content', { contentId, count: images.length });
      return images;
    } catch (error) {
      logger.error('Failed to get images for content', { contentId, error });
      throw new Error('Failed to retrieve images for content.');
    }
  }
}
