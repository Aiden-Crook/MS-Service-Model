import { Request, Response, NextFunction } from 'express';
import { ImageService } from '../services/image.service';
import { logger } from '../utils/logger';
import multer from 'multer';
import { AuthenticatedRequest } from '../types/auth.types';

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Allow images and common document types
    const allowedMimeTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain',
      'text/csv',
      'application/zip',
      'application/json'
    ];
    
    if (file.mimetype.startsWith('image/') || allowedMimeTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('File type not supported'));
    }
  }
});

export class ImageController {
  private imageService: ImageService;

  constructor() {
    this.imageService = new ImageService();
  }

  getAllImages = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }
      const images = await this.imageService.getAllImages();
      res.json({
        success: true,
        data: images,
        count: images.length
      });
    } catch (error) {
      next(error);
    }
  };

  getImageById = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }
      const { id } = req.params;
      const image = await this.imageService.getImageById(id);

      if (!image) {
        res.status(404).json({
          success: false,
          error: 'Image not found'
        });
        return;
      }

      res.json({
        success: true,
        data: image
      });
    } catch (error) {
      next(error);
    }
  };

  uploadImage = [
    upload.single('image'),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
      try {
        if (!req.user) {
          res.status(401).json({ success: false, error: 'Unauthorized' });
          return;
        }

        if (!req.file) {
          res.status(400).json({
            success: false,
            error: 'No image file provided'
          });
          return;
        }

        const userId = req.user?.userId;
        // Check both tenantId from user object and header/middleware
        const tenantId = req.tenantId;

        const { buffer, originalname, mimetype } = req.file;
        const { submissionId, type } = req.body;

        const { image } = await this.imageService.processAndSaveImage(
          buffer, 
          originalname, 
          mimetype,
          userId,
          tenantId,
          { submissionId, type }
        );

        res.status(201).json({
          success: true,
          data: image,
          message: 'Image uploaded successfully'
        });
      } catch (error) {
        next(error);
      }
    }
  ];

  deleteImage = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }
      const { id } = req.params;
      await this.imageService.deleteImage(id);

      res.json({
        success: true,
        message: 'Image deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  };

  getImagesByContentId = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }
      const { contentId } = req.params;
      const images = await this.imageService.getImagesByContentId(contentId);

      res.json({
        success: true,
        data: images,
        count: images.length
      });
    } catch (error) {
      next(error);
    }
  };
}
