import { Request, Response } from 'express';
import { integrationService } from '../services/integration.service';
import { FormService } from '../services/form.service';
import { logger } from '../utils/logger';
import { AuthenticatedRequest } from '../types/auth.types';
import multer from 'multer';
import { applyDataProcessing } from '../utils/data-processing';
import { AppError } from '../utils/AppError';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  }
});

export class IntegrationController {
  uploadFile = [
    upload.single('file'),
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      try {
        if (!req.file) {
          res.status(400).json({ error: 'No file provided' });
          return;
        }

        const { buffer, originalname, mimetype } = req.file;
        const { submissionId, type } = req.body;
        const userId = req.user?.userId;
        const tenantId = req.tenantId;

        const filePath = await integrationService.saveFile(
          buffer, 
          originalname, 
          mimetype, 
          userId, 
          tenantId,
          { submissionId, type }
        );

        res.json({ success: true, filePath });
      } catch (error) {
        logger.error('Error uploading file:', error);
        res.status(500).json({ error: 'Internal server error' });
      }
    }
  ];

  async getIntegrations(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const tenantId = req.tenantId;
      const tenantRole = req.tenantRole;
      
      // Check if user has access to all tenant integrations
      const isTenantAdmin = tenantRole === 'admin';
      const isGlobalAdmin = req.user?.role === 'superadmin' || req.user?.role === 'org_admin' || req.user?.role === 'org_owner';

      if (tenantId && (isTenantAdmin || isGlobalAdmin)) {
          const tenantIntegrations = await integrationService.getTenantIntegrations(tenantId);
          const userIntegrations = await integrationService.getUserIntegrations(userId);
          
          // Merge and deduplicate
          const all = [...tenantIntegrations, ...userIntegrations];
          const uniqueMap = new Map();
          all.forEach(i => uniqueMap.set(i.id, i));
          
          res.json(Array.from(uniqueMap.values()));
          return;
      }

      const integrations = await integrationService.getUserIntegrations(userId);
      res.json(integrations);
    } catch (error) {
      logger.error('Error fetching integrations:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getIntegration(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const { id } = req.params;
      const integration = await integrationService.getIntegration(id, userId);
      
      if (!integration) {
        res.status(404).json({ error: 'Integration not found' });
        return;
      }

      res.json(integration);
    } catch (error) {
      logger.error('Error fetching integration:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async createIntegration(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const tenantId = req.tenantId;
      const data = { ...req.body };
      if (tenantId) {
          data.tenantId = tenantId;
      }

      const integration = await integrationService.createIntegration(userId, data);
      res.status(201).json(integration);
    } catch (error) {
      logger.error('Error creating integration:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async updateIntegration(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const { id } = req.params;
      const integration = await integrationService.updateIntegration(id, userId, req.body);
      
      if (!integration) {
        res.status(404).json({ error: 'Integration not found' });
        return;
      }

      res.json(integration);
    } catch (error) {
      logger.error('Error updating integration:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async deleteIntegration(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const { id } = req.params;
      const success = await integrationService.deleteIntegration(id, userId);
      
      if (!success) {
        res.status(404).json({ error: 'Integration not found' });
        return;
      }

      res.status(204).send();
    } catch (error) {
      logger.error('Error deleting integration:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async testConnection(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const { type, config } = req.body;
      if (!type || !config) {
        res.status(400).json({ error: 'Missing type or config' });
        return;
      }

      const result = await integrationService.testConnection(type, config, userId);
      
      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      logger.error('Error testing connection:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async fetchData(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;
      const { query, filters, distinct, limit, _formId, _versionId, _password } = req.body;

      // Trusted query text to actually execute. For an authenticated caller (admin/builder
      // preview) this is the client-supplied query, matching today's trust level. For an
      // unauthenticated (public form-fill) caller it is overwritten below with the
      // server-loaded, published form schema's own stored template — a public form ID is not a
      // secret, so "this integration is referenced by some public form" does not make it safe
      // to also trust arbitrary client-supplied SQL text.
      let trustedQuery = query;

      if (!userId) {
        if (!_formId) {
          res.status(401).json({ error: 'Unauthorized: Authentication or Form Context required' });
          return;
        }

        const formService = new FormService();
        const form = await formService.getPublicForm(_formId, _versionId, _password);
        if (!form) {
          res.status(403).json({ error: 'Access denied: Invalid form or credentials' });
          return;
        }

        const isAuthorized = formService.validateDataSourceAccess(form, id);
        if (!isAuthorized) {
          res.status(403).json({ error: 'Access denied: Integration not authorized for this form' });
          return;
        }

        trustedQuery = formService.getDataSourceQueryTemplate(form, id) || undefined;
      }

      let data = await integrationService.fetchData(id, userId, { query: trustedQuery });

      // Apply post-processing (filters, distinct, limit)
      data = applyDataProcessing(data, { filters, distinct, limit });

      res.json(data);
    } catch (error) {
      logger.error('Error fetching data:', error);
      if (error instanceof AppError) {
        res.status(error.statusCode).json({ error: error.message });
      } else {
        res.status(500).json({ error: error instanceof Error ? error.message : 'Internal server error' });
      }
    }
  }

  async getIntegrationObjects(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const { id } = req.params;
      const objects = await integrationService.getIntegrationObjects(id, userId);
      res.json(objects);
    } catch (error) {
      logger.error('Error fetching integration objects:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getIntegrationObjectFields(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      const { id, objectName } = req.params;
      const fields = await integrationService.getIntegrationObjectFields(id, objectName, userId);
      res.json(fields);
    } catch (error) {
      logger.error('Error fetching integration object fields:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getSalesforceAuthUrl(req: AuthenticatedRequest, res: Response) {
    try {
      const { env, clientId, redirectUri, state } = req.query;
      
      if (!clientId || !redirectUri) {
        res.status(400).json({ error: 'Missing required parameters' });
        return;
      }

      const url = integrationService.getSalesforceAuthUrl(
        (env as 'production' | 'sandbox') || 'production',
        clientId as string,
        redirectUri as string,
        state as string || ''
      );
      
      res.json({ url });
    } catch (error) {
      logger.error('Error generating Salesforce auth URL:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async exchangeSalesforceCode(req: AuthenticatedRequest, res: Response) {
    try {
      const { code, env, clientId, clientSecret, redirectUri } = req.body;

      if (!code || !clientId || !clientSecret || !redirectUri) {
        res.status(400).json({ error: 'Missing required parameters' });
        return;
      }

      const tokenData = await integrationService.exchangeSalesforceCode(
        code,
        (env as 'production' | 'sandbox') || 'production',
        clientId,
        clientSecret,
        redirectUri
      );
      
      res.json(tokenData);
    } catch (error) {
      logger.error('Error exchanging Salesforce code:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Internal server error' });
    }
  }

  // --- Google Auth ---

  async getGoogleAuthUrl(req: AuthenticatedRequest, res: Response) {
    try {
      const { clientId, redirectUri, state } = req.query;
      if (!redirectUri || !state) {
        res.status(400).json({ error: 'Missing required parameters' });
        return;
      }

      const url = integrationService.getGoogleAuthUrl(
        clientId as string, 
        redirectUri as string, 
        state as string
      );
      
      res.json({ url });
    } catch (error) {
      logger.error('Error generating Google auth URL:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Internal server error' });
    }
  }

  async exchangeGoogleCode(req: AuthenticatedRequest, res: Response) {
    try {
      const { code, clientId, clientSecret, redirectUri } = req.body;
      if (!code || !redirectUri) {
        res.status(400).json({ error: 'Missing required parameters' });
        return;
      }

      const tokenData = await integrationService.exchangeGoogleCode(
        code, 
        clientId, 
        clientSecret, 
        redirectUri
      );
      
      res.json(tokenData);
    } catch (error) {
      logger.error('Error exchanging Google code:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Internal server error' });
    }
  }

  // --- Microsoft Auth ---

  async getMicrosoftAuthUrl(req: AuthenticatedRequest, res: Response) {
    try {
      const { clientId, redirectUri, state, tenantId } = req.query;
      if (!redirectUri || !state) {
        res.status(400).json({ error: 'Missing required parameters' });
        return;
      }

      const url = integrationService.getMicrosoftAuthUrl(
        clientId as string, 
        redirectUri as string, 
        state as string,
        tenantId as string
      );
      
      res.json({ url });
    } catch (error) {
      logger.error('Error generating Microsoft auth URL:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Internal server error' });
    }
  }

  async exchangeMicrosoftCode(req: AuthenticatedRequest, res: Response) {
    try {
      const { code, clientId, clientSecret, redirectUri, tenantId } = req.body;
      if (!code || !redirectUri) {
        res.status(400).json({ error: 'Missing required parameters' });
        return;
      }

      const tokenData = await integrationService.exchangeMicrosoftCode(
        code, 
        clientId, 
        clientSecret, 
        redirectUri,
        tenantId
      );
      
      res.json(tokenData);
    } catch (error) {
      logger.error('Error exchanging Microsoft code:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Internal server error' });
    }
  }
}

export const integrationController = new IntegrationController();
