import { Request, Response, NextFunction } from 'express';
import { DocumentService } from '../services/document.service';
import { logger } from '../utils/logger';
import { AuthenticatedRequest } from '../types/auth.types';
import multer from 'multer';
import { verifyFileContent } from '../utils/file-validation';

const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
  'application/zip',
  'application/json',
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp'
];

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit for documents
  },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_DOCUMENT_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${file.mimetype} not supported`));
    }
  }
});

export class DocumentController {
  private documentService: DocumentService;

  constructor() {
    this.documentService = new DocumentService();
  }

  getAllDocuments = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tenantId = req.tenantId;

      const documents = await this.documentService.getAllDocuments(tenantId);
      res.json({
        success: true,
        data: documents,
        count: documents.length
      });
    } catch (error) {
      next(error);
    }
  };

  getDocumentById = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const document = await this.documentService.getDocumentById(id);

      if (!document) {
        res.status(404).json({
          success: false,
          error: 'Document not found'
        });
        return;
      }

      res.json({
        success: true,
        data: document
      });
    } catch (error) {
      next(error);
    }
  };

  streamDocument = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const tenantId = req.tenantId;

      const { stream, document } = await this.documentService.getStream(id);

      // Security check: ensure document belongs to tenant
      if (document.tenantId && document.tenantId !== tenantId && req.user?.role !== 'superadmin') {
        res.status(403).json({
          success: false,
          error: 'Unauthorized access to document'
        });
        return;
      }

      res.setHeader('Content-Type', document.mimeType);
      res.setHeader('Content-Disposition', `inline; filename="${document.originalName}"`);

      stream.pipe(res);
    } catch (error) {
      next(error);
    }
  };

  uploadDocument = [
    upload.single('file'),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
      try {
        if (!req.file) {
          res.status(400).json({
            success: false,
            error: 'No file provided'
          });
          return;
        }

        const userId = req.user?.userId;
        const tenantId = req.tenantId;

        const { buffer, originalname, mimetype } = req.file;
        const { submissionId, type } = req.body;

        const validation = await verifyFileContent(buffer, mimetype, ALLOWED_DOCUMENT_MIME_TYPES);
        if (!validation.valid) {
          logger.warn(`Document upload rejected: ${validation.reason}`, { originalname, claimedMimeType: mimetype, userId });
          res.status(400).json({
            success: false,
            error: 'File content does not match an allowed file type'
          });
          return;
        }

        const document = await this.documentService.saveDocument(
          buffer,
          originalname,
          mimetype,
          userId,
          tenantId,
          undefined,
          {
            submissionId,
            type: type || 'System'
          }
        );

        res.status(201).json({
          success: true,
          data: document
        });
      } catch (error: any) {
        if (error.message === 'Storage limit exceeded for this tenant') {
          res.status(413).json({
            success: false,
            error: error.message
          });
          return;
        }
        next(error);
      }
    }
  ];

  deleteDocument = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      await this.documentService.deleteDocument(id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  };
}
