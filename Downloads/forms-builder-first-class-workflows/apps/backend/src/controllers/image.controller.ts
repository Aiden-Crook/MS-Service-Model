import { Request, Response, NextFunction } from 'express';
import { ImageService } from '../services/image.service';
import { logger } from '../utils/logger';
import multer from 'multer';
import { AuthenticatedRequest } from '../types/auth.types';
import { verifyFileContent } from '../utils/file-validation';

// Allow images and common document types. Explicit raster formats only - no
// "image/*" wildcard, which would also match image/svg+xml. SVG is script-capable
// XML that browsers execute on direct navigation even with a correct Content-Type,
// so it must never be treated as a plain image upload regardless of what any
// downstream image-processing library happens to support in a given environment.
const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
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

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_IMAGE_MIME_TYPES.includes(file.mimetype)) {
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

        const validation = await verifyFileContent(buffer, mimetype, ALLOWED_IMAGE_MIME_TYPES);
        if (!validation.valid) {
          logger.warn(`Image upload rejected: ${validation.reason}`, { originalname, claimedMimeType: mimetype, userId });
          res.status(400).json({
            success: false,
            error: 'File content does not match an allowed file type'
          });
          return;
        }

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
