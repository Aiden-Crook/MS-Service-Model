import { Request, Response } from 'express';
import { DataSourceService } from '../services/data-source.service';
import { FormService } from '../services/form.service';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';
import { AuthenticatedRequest } from '../types/auth.types';
import { isGlobalTenantAdmin } from '../middleware/auth.middleware';
import { GlobalRole } from '../types/rbac.types';

export class DataSourceController {
  private dataSourceService: DataSourceService;

  constructor() {
    this.dataSourceService = new DataSourceService();
  }

  create = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { name, description, integrationId, config, entities } = req.body;
      const tenantId = req.tenantId;

      if (!tenantId) {
        throw new AppError('Tenant ID is required', 400);
      }

      const dataSource = await this.dataSourceService.create({
        name,
        description,
        integrationId,
        config,
        entities,
        tenantId
      });

      res.status(201).json(dataSource);
    } catch (error) {
      logger.error('Error creating data source:', error);
      if (error instanceof AppError) {
        res.status(error.statusCode).json({ message: error.message });
      } else {
        res.status(500).json({ message: 'Internal server error' });
      }
    }
  };

  update = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const { name, description, config, entities } = req.body;

      const dataSource = await this.dataSourceService.update(id, {
        name,
        description,
        config,
        entities
      }, req.tenantId);

      res.json(dataSource);
    } catch (error) {
      logger.error('Error updating data source:', error);
      if (error instanceof AppError) {
        res.status(error.statusCode).json({ message: error.message });
      } else {
        res.status(500).json({ message: 'Internal server error' });
      }
    }
  };

  delete = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      await this.dataSourceService.delete(id, req.tenantId);
      res.status(204).send();
    } catch (error) {
      logger.error('Error deleting data source:', error);
      if (error instanceof AppError) {
        res.status(error.statusCode).json({ message: error.message });
      } else {
        res.status(500).json({ message: 'Internal server error' });
      }
    }
  };

  getOne = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const dataSource = await this.dataSourceService.findById(id, req.tenantId);
      if (!dataSource) {
        throw new AppError('Data source not found', 404);
      }
      res.json(dataSource);
    } catch (error) {
      logger.error('Error fetching data source:', error);
      if (error instanceof AppError) {
        res.status(error.statusCode).json({ message: error.message });
      } else {
        res.status(500).json({ message: 'Internal server error' });
      }
    }
  };

  getAll = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const tenantId = req.tenantId;
      if (!tenantId) {
        throw new AppError('Tenant ID is required', 400);
      }
      const dataSources = await this.dataSourceService.findAll(tenantId);
      res.json(dataSources);
    } catch (error) {
      logger.error('Error fetching data sources:', error);
      if (error instanceof AppError) {
        res.status(error.statusCode).json({ message: error.message });
      } else {
        res.status(500).json({ message: 'Internal server error' });
      }
    }
  };

  execute = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const userId = req.user?.userId;

      // Allow passing runtime parameters (e.g. query params for filtering)
      const params = req.query as any;

      let authoritativeQueryTemplate: string | undefined;
      let authoritativeObjectName: string | undefined;
      const formId = params._formId;

      // Access Control Logic. The discriminator is whether this is a genuine form-fill request
      // (identified by _formId being present) — NOT whether the caller happens to have a
      // session. A logged-in user filling someone else's public form is just as untrusted, for
      // this data source's purposes, as an anonymous filler: they must go through the same
      // form-schema-reference check and never get to supply their own query/config overrides.
      // Only a call with no form context at all (the admin/builder canvas testing its own data
      // source directly) is treated as a trusted, tenant-scoped admin action.
      if (formId) {
        const versionId = params._versionId;
        const password = params._password;

        // Validate Form Access
        const formService = new FormService();
        let form = await formService.getPublicForm(formId, versionId, password);

        // Preview/"Test" mode: the form-builder's Test view loads an unpublished draft via the
        // authenticated /forms/:id endpoint (FormController.getForm), which allows the owning
        // user to see it before publishing. Data-source-bound fields rendered on that same page
        // hit this route too, so mirror that endpoint's ownership/tenant check here rather than
        // rejecting every unpublished-draft preview via the publish-only getPublicForm check
        // above. Only applies when no specific versionId was requested, matching getForm's own
        // "current draft" behavior.
        if (!form && !versionId) {
          const draftForm = await formService.getForm(formId);
          const userRole = req.user?.role;
          const ownsForm = !!draftForm && !!userId &&
            (userRole === GlobalRole.SUPER_ADMIN || draftForm.userId === userId) &&
            (userRole === GlobalRole.SUPER_ADMIN || !req.tenantId || !draftForm.tenantId || draftForm.tenantId === req.tenantId);

          if (ownsForm) {
            form = { ...draftForm, schema: (draftForm as any).draftSchema || draftForm.schema } as any;
          }
        }

        if (!form) {
          throw new AppError('Access denied: Invalid form or credentials', 403);
        }

        // Validate Data Source Usage in Form
        const isAuthorized = formService.validateDataSourceAccess(form, id);
        if (!isAuthorized) {
          throw new AppError('Access denied: Data source not authorized for this form', 403);
        }

        // For a database query-mode source, the SQL text must come from this server-loaded,
        // published form schema — never from the client request — so a tampered request can't
        // smuggle in different SQL. Non-database types and table-mode bindings are unaffected
        // (this resolves to null for them).
        authoritativeQueryTemplate = formService.getDataSourceQueryTemplate(form, id) || undefined;

        // Table-mode bindings identify which table to read via objectName/tableName, which
        // execute() strips from an unauthenticated request's params (PUBLIC_EXECUTE_ALLOWED_KEYS)
        // for the same reason query text is never trusted from the client above — so resolve it
        // from the same server-loaded, published form schema instead.
        authoritativeObjectName = formService.getDataSourceObjectName(form, id) || undefined;
      } else {
        if (!userId) {
          throw new AppError('Unauthorized: Authentication or Form Context required', 401);
        }

        // Admin/builder canvas call testing the raw data source directly: this route uses
        // optionalAuthenticateToken (not protect + requireTenantMembership, since it must also
        // serve form-fill requests above), so tenant membership isn't verified by route
        // middleware here — check it explicitly. req.tenantId itself is derived from the
        // client-controllable x-tenant-id header when no subdomain resolved it, so its mere
        // presence proves nothing without this check.
        if (!isGlobalTenantAdmin(req.user?.role)) {
          if (!req.tenantId) {
            throw new AppError('Tenant ID is required', 400);
          }
          if (!req.tenantRole) {
            throw new AppError('You are not a member of this tenant', 403);
          }
        }
      }

      // isAuthenticated here means "trusted admin/builder call" (full param/config override
      // trust) — not merely "has a valid session." A form-fill request (formId present) always
      // gets the restricted, allowlisted trust level, whether or not its caller happens to be
      // logged in.
      const isTrustedAdminCall = !formId;
      const data = await this.dataSourceService.execute(id, userId, params, isTrustedAdminCall, authoritativeQueryTemplate, req.tenantId, authoritativeObjectName);
      res.json(data);
    } catch (error: any) {
      logger.error('Error executing data source:', error);
      if (error instanceof AppError) {
        res.status(error.statusCode).json({ message: error.message });
      } else {
        // Return actual error message for debugging purposes
        res.status(500).json({ message: error.message || 'Internal server error' });
      }
    }
  };

  discoverSchema = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params; // If ID exists, it's an existing DS
      const { config, integrationId } = req.body; // Or providing config directly for preview
      const userId = req.user?.userId;

      if (!userId) {
        throw new AppError('User ID is required', 401);
      }

      const schema = await this.dataSourceService.discoverSchema(id, userId, config, integrationId, req.tenantId);
      res.json(schema);
    } catch (error) {
      logger.error('Error discovering schema:', error);
      if (error instanceof AppError) {
        res.status(error.statusCode).json({ message: error.message });
      } else {
        res.status(500).json({ message: 'Internal server error' });
      }
    }
  };

  saveSchema = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      const { entities } = req.body;
      const userId = req.user?.userId;

      if (!userId) {
        throw new AppError('User ID is required', 401);
      }

      const dataSource = await this.dataSourceService.update(id, { entities }, req.tenantId);
      res.json(dataSource);
    } catch (error) {
      logger.error('Error saving schema:', error);
      if (error instanceof AppError) {
        res.status(error.statusCode).json({ message: error.message });
      } else {
        res.status(500).json({ message: 'Internal server error' });
      }
    }
  };
}
