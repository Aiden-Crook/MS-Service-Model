import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import fs from 'fs/promises';
import path from 'path';
import multer from 'multer';
import { logger } from '../utils/logger';
import { PdfEngine } from '../lib/docgen/PdfEngine';
import { DocxEngine } from '../lib/docgen/DocxEngine';
import { TemplateEngine } from '../lib/docgen/TemplateEngine';
import { DocumentParser } from '../lib/docgen/DocumentParser';
import {
  GenerateDocumentRequestSchema,
  ValidateTemplateRequestSchema,
} from '../schemas/docgen.schema';
import { AuthenticatedRequest } from '../types/auth.types';

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const tempDir = path.join(process.cwd(), 'temp', 'uploads');
      cb(null, tempDir);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    },
  }),
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    const allowedMimeTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];

    if (allowedMimeTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('File type not supported. Only .pdf and .docx files are allowed.'));
    }
  },
});

export class DocGenController {
  private pdfEngine: PdfEngine;
  private docxEngine: DocxEngine;
  private templateEngine: TemplateEngine;

  constructor() {
    this.pdfEngine = new PdfEngine();
    this.docxEngine = new DocxEngine();
    this.templateEngine = new TemplateEngine();
  }

  static upload = upload.single('document');

  generateDocument = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const userId = req.user?.userId;
      const tenantId = req.tenantId;

      const validationResult = GenerateDocumentRequestSchema.safeParse(req.body);

      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Invalid request data',
          details: validationResult.error.errors,
        });
        return;
      }

      const { format, data, options } = validationResult.data;

      const docOptions: any = {
        filename: options?.filename || `document.${format}`,
      };

      if (tenantId) docOptions.tenantId = tenantId;
      if (userId) docOptions.userId = userId;

      let result;
      if (format === 'pdf') {
        result = await this.pdfEngine.generate(null as any, data || {}, docOptions);
      } else if (format === 'docx') {
        result = await this.docxEngine.generate(null as any, data || {}, docOptions);
      } else {
        res.status(400).json({
          success: false,
          error: 'Unsupported format',
        });
        return;
      }

      res.json({
        success: true,
        data: result,
      });

      logger.info('[DocGen] Document generated successfully', {
        format,
        userId,
        tenantId,
        filename: result.filename,
      });
    } catch (error) {
      logger.error('[DocGen] Failed to generate document', error);
      next(error);
    }
  };

  generatePdf = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const validationResult = GenerateDocumentRequestSchema.safeParse(req.body);

      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Invalid request data',
          details: validationResult.error.errors,
        });
        return;
      }

      const { data, options } = validationResult.data;
      const docOptions = {
        filename: options?.filename || 'document.pdf',
      };

      const result = await this.pdfEngine.generate(null, data || {}, docOptions);

      res.json({
        success: true,
        data: result,
      });

      logger.info('[DocGen] PDF generated successfully', {
        filename: result.filename,
        size: result.size,
      });
    } catch (error) {
      logger.error('[DocGen] Failed to generate PDF', error);
      next(error);
    }
  };

  generateDocx = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const validationResult = GenerateDocumentRequestSchema.safeParse(req.body);

      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Invalid request data',
          details: validationResult.error.errors,
        });
        return;
      }

      const { data, options } = validationResult.data;
      const docOptions = {
        filename: options?.filename || 'document.docx',
      };

      const result = await this.docxEngine.generate(null as any, data || {}, docOptions);

      res.json({
        success: true,
        data: result,
      });

      logger.info('[DocGen] DOCX generated successfully', {
        filename: result.filename,
        size: result.size,
      });
    } catch (error) {
      logger.error('[DocGen] Failed to generate DOCX', error);
      next(error);
    }
  };

  validateTemplate = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const validationResult = ValidateTemplateRequestSchema.safeParse(req.body);

      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Invalid request data',
          details: validationResult.error.errors,
        });
        return;
      }

      const { template, data } = validationResult.data;

      let variables: string[] = [];
      let errors: string[] = [];

      try {
        if (template.format === 'docx') {
          variables = await this.docxEngine.discoverVariables({
            name: template.content,
            buffer: Buffer.from(template.content),
            format: 'docx',
          });
        } else if (template.format === 'pdf') {
          res.json({
            success: true,
            data: {
              variables: [],
              isValid: true,
              note: 'PDF templates are generated dynamically',
            },
          });
          return;
        }

        if (data) {
          const missingVars = variables.filter(v => !(v in data));
          if (missingVars.length > 0) {
            errors.push(`Missing data for variables: ${missingVars.join(', ')}`);
          }
        }

        res.json({
          success: true,
          data: {
            variables,
            isValid: errors.length === 0,
            errors: errors.length > 0 ? errors : undefined,
          },
        });
      } catch (error) {
        res.status(400).json({
          success: false,
          error: 'Failed to validate template',
          details: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    } catch (error) {
      logger.error('[DocGen] Failed to validate template', error);
      next(error);
    }
  };

  getSupportedFormats = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      res.json({
        success: true,
        data: {
          formats: [
            {
              name: 'pdf',
              displayName: 'PDF',
              mimeType: 'application/pdf',
              features: [
                'tables',
                'charts',
                'headers',
                'footers',
                'images',
                'watermarks',
              ],
            },
            {
              name: 'docx',
              displayName: 'Word Document',
              mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
              features: [
                'tables',
                'charts',
                'headers',
                'footers',
                'images',
                'richText',
              ],
            },
          ],
          chartTypes: ['column', 'bar', 'pie', 'line', 'area'],
        },
      });
    } catch (error) {
      logger.error('[DocGen] Failed to get supported formats', error);
      next(error);
    }
  };

  getAllTemplates = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }
      const { category } = req.query;

      let templates;
      if (category && typeof category === 'string') {
        templates = this.templateEngine.getTemplatesByCategory(category);
      } else {
        templates = this.templateEngine.getAllTemplates();
      }

      res.json({
        success: true,
        data: templates,
      });

      logger.info('[DocGen] Retrieved all templates', {
        count: templates.length,
        category: category || 'all',
      });
    } catch (error) {
      logger.error('[DocGen] Failed to get templates', error);
      next(error);
    }
  };

  getTemplateById = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }
      const { id } = req.params;

      const template = this.templateEngine.getTemplate(id);

      if (!template) {
        res.status(404).json({
          success: false,
          error: 'Template not found',
        });
        return;
      }

      res.json({
        success: true,
        data: template,
      });

      logger.info('[DocGen] Retrieved template', { templateId: id });
    } catch (error) {
      logger.error('[DocGen] Failed to get template', error);
      next(error);
    }
  };

  renderTemplate = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }
      const { templateId } = req.params;
      const { data, format = 'pdf' } = req.body;

      const result = await this.templateEngine.renderTemplate(
        templateId,
        data,
        format
      );

      res.json({
        success: true,
        data: result,
      });

      logger.info('[DocGen] Template rendered successfully', {
        templateId,
        format,
        filename: result.filename,
      });
    } catch (error) {
      logger.error('[DocGen] Failed to render template', error);

      if (error instanceof Error && error.message.includes('validation failed')) {
        res.status(400).json({
          success: false,
          error: 'Template data validation failed',
          details: error.message,
        });
      } else if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({
          success: false,
          error: error.message,
        });
      } else {
        next(error);
      }
    }
  };

  validateTemplateData = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }
      const { templateId } = req.params;
      const { data } = req.body;

      const validation = this.templateEngine.validateTemplateData(
        templateId,
        data
      );

      res.json({
        success: true,
        data: validation,
      });

      logger.info('[DocGen] Template data validated', {
        templateId,
        isValid: validation.valid,
      });
    } catch (error) {
      logger.error('[DocGen] Failed to validate template data', error);

      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({
          success: false,
          error: error.message,
        });
      } else {
        next(error);
      }
    }
  };

  getTemplatePreview = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }
      const { templateId } = req.params;

      const previewData = this.templateEngine.getTemplatePreview(templateId);

      const template = this.templateEngine.getTemplate(templateId);

      res.json({
        success: true,
        data: {
          template,
          previewData,
        },
      });

      logger.info('[DocGen] Retrieved template preview', { templateId });
    } catch (error) {
      logger.error('[DocGen] Failed to get template preview', error);

      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({
          success: false,
          error: error.message,
        });
      } else {
        next(error);
      }
    }
  };

  streamDocumentPreview = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }
      const { templateId } = req.params;
      const { data, format = 'pdf' } = req.body;

      const previewData = data || this.templateEngine.getTemplatePreview(templateId);

      const result = await this.templateEngine.renderTemplate(
        templateId,
        previewData,
        format
      );

      res.setHeader('Content-Type', result.mimeType);
      res.setHeader('Content-Disposition', `inline; filename="${result.filename}"`);

      const filePath = path.join(process.cwd(), 'uploads', result.key);
      const fileContent = await fs.readFile(filePath);

      res.send(fileContent);

      logger.info('[DocGen] Document preview streamed', {
        templateId,
        format,
        filename: result.filename,
      });
    } catch (error) {
      logger.error('[DocGen] Failed to stream document preview', error);

      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({
          success: false,
          error: error.message,
        });
      } else {
        next(error);
      }
    }
  };

  createTemplate = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }
      const userId = req.user.userId;

      const templateData = req.body;

      const template = this.templateEngine.createTemplate({
        ...templateData,
        metadata: {
          ...templateData.metadata,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: userId || '',
          version: 1,
        },
      });

      res.json({
        success: true,
        data: template,
      });

      logger.info('[DocGen] Template created successfully', {
        templateId: template.id,
        userId,
      });
    } catch (error) {
      logger.error('[DocGen] Failed to create template', error);
      next(error);
    }
  };

  updateTemplate = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }
      const { id } = req.params;

      const existingTemplate = this.templateEngine.getTemplate(id);
      if (!existingTemplate) {
        res.status(404).json({
          success: false,
          error: 'Template not found',
        });
        return;
      }

      const templateData = req.body;

      const updatedTemplate = this.templateEngine.updateTemplate(id, {
        ...templateData,
        metadata: {
          ...existingTemplate.metadata,
          ...templateData.metadata,
          updatedAt: new Date(),
          version: existingTemplate.metadata.version + 1,
        },
      });

      if (!updatedTemplate) {
        res.status(500).json({
          success: false,
          error: 'Failed to update template',
        });
        return;
      }

      res.json({
        success: true,
        data: updatedTemplate,
      });

      logger.info('[DocGen] Template updated successfully', {
        templateId: id,
        version: updatedTemplate.metadata.version,
      });
    } catch (error) {
      logger.error('[DocGen] Failed to update template', error);
      next(error);
    }
  };

  deleteTemplate = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }
      const { id } = req.params;

      const existingTemplate = this.templateEngine.getTemplate(id);
      if (!existingTemplate) {
        res.status(404).json({
          success: false,
          error: 'Template not found',
        });
        return;
      }

      this.templateEngine.deleteTemplate(id);

      res.json({
        success: true,
        message: 'Template deleted successfully',
      });

      logger.info('[DocGen] Template deleted successfully', { templateId: id });
    } catch (error) {
      logger.error('[DocGen] Failed to delete template', error);
      next(error);
    }
  };

  createTemplateFromText = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }
      const { name, content } = req.body;

      if (!name || !content) {
        res.status(400).json({
          success: false,
          error: 'Name and content are required',
        });
        return;
      }

      const parsed = DocumentParser.parseTextContent(content, name);
      const template = DocumentParser.convertToTemplate(parsed);
      const createdTemplate = this.templateEngine.createTemplate(template);

      res.json({
        success: true,
        data: createdTemplate,
      });

      logger.info('[DocGen] Template created from text', { templateId: createdTemplate.id });
    } catch (error) {
      logger.error('[DocGen] Failed to create template from text', error);
      next(error);
    }
  };

  createEmptyTemplate = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }
      const { name } = req.body;

      if (!name) {
        res.status(400).json({
          success: false,
          error: 'Name is required',
        });
        return;
      }

      const template = DocumentParser.createEmptyTemplate(name);
      const createdTemplate = this.templateEngine.createTemplate(template);

      res.json({
        success: true,
        data: createdTemplate,
      });

      logger.info('[DocGen] Empty template created', { templateId: createdTemplate.id });
    } catch (error) {
      logger.error('[DocGen] Failed to create empty template', error);
      next(error);
    }
  };

  uploadDocument = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Unauthorized' });
        return;
      }
      if (!req.file) {
        res.status(400).json({
          success: false,
          error: 'No file uploaded',
        });
        return;
      }

      const { originalname, path: filePath } = req.file;
      const fileExt = path.extname(originalname).toLowerCase();
      const defaultName = path.basename(originalname, fileExt);

      let parsedDocument;

      if (fileExt === '.docx') {
        parsedDocument = await DocumentParser.parseDocxFile(filePath, defaultName);
      } else if (fileExt === '.pdf') {
        parsedDocument = await DocumentParser.parsePdfFile(filePath, defaultName);
      } else {
        res.status(400).json({
          success: false,
          error: 'Unsupported file format. Only .docx and .pdf files are supported.',
        });
        return;
      }

      const template = DocumentParser.convertToTemplate(parsedDocument);
      template.sourceFilePath = filePath;
      const createdTemplate = this.templateEngine.createTemplate(template);

      res.json({
        success: true,
        data: createdTemplate,
      });

      logger.info('[DocGen] Document uploaded and parsed', {
        fileName: originalname,
        templateId: createdTemplate.id,
      });
    } catch (error) {
      logger.error('[DocGen] Failed to upload document', error);
      next(error);
    }
  };
}
