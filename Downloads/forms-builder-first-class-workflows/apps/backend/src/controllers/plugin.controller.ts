import { Response, NextFunction } from 'express';
import { pluginService } from '../services/plugin.service';
import { AppError } from '../utils/AppError';
import { AuthenticatedRequest } from '../types/auth.types';
import { isGlobalTenantAdmin } from '../middleware/auth.middleware';
import { prisma } from '../lib/prisma';

// The frontend legitimately requests a specific tenantId via query/body param (not just
// req.tenantId, which is derived from subdomain/header and often doesn't match what the
// client is actually asking for). That requested tenantId must still be verified against
// the authenticated user's real membership before being honored, or any authenticated user
// could view/toggle another tenant's plugin configuration by passing an arbitrary tenantId.
async function verifyTenantAccess(req: AuthenticatedRequest, tenantId: string): Promise<boolean> {
  if (isGlobalTenantAdmin(req.user?.role)) return true;
  if (!req.user?.userId) return false;
  const membership = await prisma.tenantMember.findUnique({
    where: { userId_tenantId: { userId: req.user.userId, tenantId } }
  });
  return !!membership;
}

function actorFromRequest(req: AuthenticatedRequest) {
  return {
    organizationId: req.user?.organizationId ?? null,
    isSuperadmin: req.user?.role === 'superadmin',
  };
}

export class PluginController {
  async getPlugins(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const scope = req.query.scope as string;
      if (scope !== 'store' && scope !== 'mine') {
        throw new AppError("Query param 'scope' must be 'store' or 'mine'", 400);
      }

      const tenantId = (req.query.tenantId as string) || req.tenantId;
      if (tenantId && !(await verifyTenantAccess(req, tenantId))) {
        res.status(403).json({ error: 'You are not a member of this tenant' });
        return;
      }

      const { organizationId } = actorFromRequest(req);
      const plugins = await pluginService.getAllPlugins({
        scope,
        organizationId,
        tenantId,
        type: req.query.type as string | undefined,
      });
      res.json(plugins);
    } catch (error) {
      next(error);
    }
  }

  // Every plugin currently enabled for this tenant, regardless of ownership - what an
  // admin actually installed from the Store (or their own org's plugin), so it can be
  // shown and uninstalled from one place rather than only visible on the Store page.
  async getInstalledPlugins(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const tenantId = (req.query.tenantId as string) || req.tenantId;
      if (!tenantId) {
        throw new AppError('Tenant ID is required', 400);
      }
      if (!(await verifyTenantAccess(req, tenantId))) {
        res.status(403).json({ error: 'You are not a member of this tenant' });
        return;
      }
      const plugins = await pluginService.getInstalledPluginsForTenant(tenantId);
      res.json(plugins);
    } catch (error) {
      next(error);
    }
  }

  async getStorePlugins(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const tenantId = (req.query.tenantId as string) || req.tenantId;
      if (tenantId && !(await verifyTenantAccess(req, tenantId))) {
        res.status(403).json({ error: 'You are not a member of this tenant' });
        return;
      }
      const plugins = await pluginService.getAllPlugins({
        scope: 'store',
        organizationId: actorFromRequest(req).organizationId,
        tenantId,
        type: req.query.type as string | undefined,
      });
      res.json(plugins);
    } catch (error) {
      next(error);
    }
  }

  async getPlugin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const plugin = await pluginService.getPluginById(req.params.id, actorFromRequest(req));
      res.json(plugin);
    } catch (error) {
      next(error);
    }
  }

  async createPlugin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const plugin = await pluginService.createPlugin(req.body, actorFromRequest(req));
      res.status(201).json(plugin);
    } catch (error) {
      next(error);
    }
  }

  async updatePlugin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const plugin = await pluginService.updatePlugin(req.params.id, req.body, actorFromRequest(req));
      res.json(plugin);
    } catch (error) {
      next(error);
    }
  }

  async deletePlugin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      await pluginService.deletePlugin(req.params.id, actorFromRequest(req));
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }

  // Public, unauthenticated: a form-field plugin's script must be loadable by anonymous
  // visitors filling out a public form, the same as the plugin list below. Registered
  // ahead of this router's authenticateToken gate.
  async getPluginScript(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const plugin = await pluginService.getPluginById(req.params.id);

      res.setHeader('Content-Type', 'application/javascript');

      if (plugin.compiledCode) {
        res.send(plugin.compiledCode);
      } else if (plugin.scriptUrl) {
        res.redirect(plugin.scriptUrl);
      } else {
        res.status(404).send('// No script found');
      }
    } catch (error) {
      next(error);
    }
  }

  // Public, unauthenticated: lets an anonymous public-form visitor discover which
  // form-field plugins are enabled for the form's own tenant. Only safe-to-expose
  // fields are returned (see findEnabledForTenantPublic) - never code/manifest.
  async getPublicPluginsForTenant(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { tenantId } = req.params;
      if (!tenantId) {
        res.status(400).json({ error: 'tenantId is required' });
        return;
      }
      const plugins = await pluginService.getEnabledFormFieldPluginsForTenant(tenantId);
      res.json(plugins);
    } catch (error) {
      next(error);
    }
  }

  async installPlugin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const { id: pluginId } = req.params;
      const { tenantId, isEnabled, settings } = req.body;
      const finalTenantId = tenantId || req.tenantId;

      if (!finalTenantId) {
        throw new AppError('Tenant ID is required', 400);
      }
      if (!(await verifyTenantAccess(req, finalTenantId))) {
        res.status(403).json({ error: 'You are not a member of this tenant' });
        return;
      }

      if (isEnabled !== undefined) {
        await pluginService.togglePluginForTenant(pluginId, finalTenantId, isEnabled);
      }

      if (settings !== undefined) {
        await pluginService.updatePluginSettings(pluginId, finalTenantId, settings);
      }

      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
}

export const pluginController = new PluginController();
