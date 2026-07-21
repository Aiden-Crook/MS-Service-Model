import { Response, NextFunction } from 'express';
import { pluginService } from '../services/plugin.service';
import { AppError } from '../utils/AppError';
import { AuthenticatedRequest } from '../types/auth.types';

export class PluginController {
  async getPlugins(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const tenantId = (req.headers['x-tenant-id'] as string) || (req.query.tenantId as string) || req.tenantId;
      if (!tenantId) {
        throw new AppError('Tenant ID is required', 400);
      }
      const plugins = await pluginService.getAllPlugins(tenantId);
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
      const plugin = await pluginService.getPluginById(req.params.id);
      res.json(plugin);
    } catch (error) {
      next(error);
    }
  }

  async createPlugin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user || (req.user.role !== 'superadmin' && req.user.role !== 'admin')) {
        res.status(403).json({ error: 'Access denied' });
        return;
      }
      const plugin = await pluginService.createPlugin(req.body);
      res.status(201).json(plugin);
    } catch (error) {
      next(error);
    }
  }

  async updatePlugin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user || (req.user.role !== 'superadmin' && req.user.role !== 'admin')) {
        res.status(403).json({ error: 'Access denied' });
        return;
      }
      const plugin = await pluginService.updatePlugin(req.params.id, req.body);
      res.json(plugin);
    } catch (error) {
      next(error);
    }
  }

  async deletePlugin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user || (req.user.role !== 'superadmin' && req.user.role !== 'admin')) {
        res.status(403).json({ error: 'Access denied' });
        return;
      }
      await pluginService.deletePlugin(req.params.id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }

  async getPluginScript(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      // This might be called from public forms, but let's check auth for now
      // or at least tenant validation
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

  async installPlugin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const { pluginId } = req.params;
      const { tenantId, isEnabled, settings } = req.body;
      const finalTenantId = tenantId || req.tenantId;
      
      if (!finalTenantId) {
        throw new AppError('Tenant ID is required', 400);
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
