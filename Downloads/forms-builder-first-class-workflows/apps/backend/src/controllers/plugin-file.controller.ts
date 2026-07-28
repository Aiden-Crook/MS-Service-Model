import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import PizZip from 'pizzip';
import { prisma } from '../lib/prisma';
import { pluginService } from '../services/plugin.service';
import { getStorageService, IStorageService } from '../services/storage.service';
import { DocumentService } from '../services/document.service';
import { logger } from '../utils/logger';
import { AuthenticatedRequest } from '../types/auth.types';

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit (plugins can be larger than images)
  },
  fileFilter: (req, file, cb) => {
    // Allow JS, JSON, CSS, WASM, MAP, ZIP
    const allowedExtensions = ['.js', '.json', '.css', '.wasm', '.map', '.zip'];
    const ext = path.extname(file.originalname).toLowerCase();
    
    if (allowedExtensions.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type. Allowed extensions: ${allowedExtensions.join(', ')}`));
    }
  }
});

export class PluginFileController {
  private storageService: IStorageService;
  private documentService: DocumentService;

  constructor() {
    this.storageService = getStorageService();
    this.documentService = new DocumentService();
  }

  uploadPluginFile = [
    upload.single('file'),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
      try {
        if (!req.user) {
          res.status(401).json({ success: false, error: 'Unauthorized' });
          return;
        }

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
        
        // Generate unique filename to avoid collisions
        const timestamp = Date.now();
        const random = Math.random().toString(36).substring(2, 8);
        const extension = path.extname(originalname).toLowerCase();
        // Sanitize original name
        const sanitizedName = path.basename(originalname, extension).replace(/[^a-z0-9]/gi, '_');
        const filename = `plugins/${timestamp}-${sanitizedName}-${random}${extension}`;

        const document = await this.documentService.saveDocument(
            buffer,
            originalname,
            mimetype,
            userId,
            tenantId,
            filename,
            { type: 'System' }
        );

        const { url, filename: key } = document;

        logger.info('Plugin file uploaded successfully', { 
            filename: key, 
            originalName: originalname,
            size: buffer.length 
        });

        res.status(201).json({
          success: true,
          data: {
            url,
            key,
            filename: originalname,
            mimetype,
            size: buffer.length
          },
          message: 'Plugin file uploaded successfully'
        });
      } catch (error: any) {
        if (error.message === 'Storage limit exceeded for this tenant') {
          res.status(413).json({
            success: false,
            error: error.message
          });
          return;
        }
        logger.error('Failed to upload plugin file', error);
        next(error);
      }
    }
  ];

  installPluginPackage = [
    upload.single('package'),
    async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, error: 'Unauthorized' });
                return;
            }

            if (!req.file) {
                res.status(400).json({ success: false, error: 'No package file provided' });
                return;
            }

            const userId = req.user.userId;
            const tenantId = req.tenantId;

            if (path.extname(req.file.originalname).toLowerCase() !== '.zip') {
                 res.status(400).json({ success: false, error: 'Package must be a .zip file' });
                 return;
            }

            const buffer = req.file.buffer;
            
            // Unzip content
            let zip;
            try {
                zip = new PizZip(buffer);
            } catch (e) {
                res.status(400).json({ success: false, error: 'Invalid zip file' });
                return;
            }

            // Read manifest.json
            const manifestFile = zip.file('manifest.json');
            if (!manifestFile) {
                res.status(400).json({ success: false, error: 'manifest.json not found in package' });
                return;
            }

            let manifest;
            try {
                manifest = JSON.parse(manifestFile.asText());
            } catch (e) {
                 res.status(400).json({ success: false, error: 'Invalid manifest.json format' });
                 return;
            }

            // Validate manifest
            if (!manifest.key || !manifest.name || !manifest.version) {
                 res.status(400).json({ success: false, error: 'Manifest missing required fields (key, name, version)' });
                 return;
            }

            // Read main script
            const mainScriptPath = manifest.main || 'index.js';
            const scriptFile = zip.file(mainScriptPath);
            
            let scriptUrl = '';
            let code = '';
            let compiledCode = '';

            if (scriptFile) {
                // Upload script to storage
                const scriptBuffer = scriptFile.asNodeBuffer();
                const scriptName = `plugins/${manifest.key}/${manifest.version}/${mainScriptPath}`;
                
                const document = await this.documentService.saveDocument(
                    scriptBuffer, 
                    mainScriptPath, 
                    'application/javascript',
                    userId,
                    tenantId,
                    scriptName,
                    { type: 'System' }
                );
                scriptUrl = document.url;
                
                // Get code content and compile
                code = scriptFile.asText();
                try {
                  compiledCode = pluginService.compileCode(code);
                } catch (err: any) {
                  logger.warn(`Failed to compile plugin code: ${err.message}`);
                  // Fallback: use raw code if compilation fails (it might be already JS)
                  compiledCode = code;
                }
            } else {
                 // Warn but maybe allow if it's just config? But usually code is needed.
                 logger.warn(`Main script ${mainScriptPath} not found in package`);
            }

            // Ownership check: a package upload is scoped exactly like a hand-authored
            // plugin - only superadmin can produce an official (organizationId: null)
            // plugin, everyone else's upload is scoped to their own org. If a plugin with
            // this key already exists and belongs to a different org, refuse the upsert
            // rather than silently overwriting another org's plugin.
            const isSuperadmin = req.user.role === 'superadmin';
            const callerOrgId = req.user.organizationId ?? null;
            const existing = await prisma.plugin.findUnique({ where: { key: manifest.key } });
            if (existing && !isSuperadmin && existing.organizationId !== callerOrgId) {
                res.status(403).json({ success: false, error: 'A plugin with this key already exists and belongs to another organization' });
                return;
            }
            const organizationId = existing ? existing.organizationId : (isSuperadmin ? null : callerOrgId);

            // Create or Update Plugin in DB
            const pluginData = {
                name: manifest.name,
                key: manifest.key,
                description: manifest.description,
                version: manifest.version,
                author: manifest.author,
                type: manifest.type || 'custom',
                category: manifest.category || 'custom',
                configSchema: manifest.configSchema || {},
                scriptUrl: scriptUrl,
                code: code,
                compiledCode: compiledCode,
                manifest: manifest,
                isPublic: false,
                organizationId
            };

            const plugin = await prisma.plugin.upsert({
                where: { key: manifest.key },
                update: pluginData,
                create: pluginData
            });

            res.status(200).json({
                success: true,
                data: plugin,
                message: 'Plugin package installed successfully'
            });

        } catch (error) {
            logger.error('Failed to install plugin package', error);
            next(error);
        }
    }
  ];
}

export const pluginFileController = new PluginFileController();
