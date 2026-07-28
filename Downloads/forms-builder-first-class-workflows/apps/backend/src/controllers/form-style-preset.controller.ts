import { Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';
import { AppError } from '../utils/AppError';
import { AuthenticatedRequest } from '../types/auth.types';

// null = official/built-in preset (brand themes), non-null = a specific org's own saved
// preset. Mirrors the Plugin model's organizationId convention.
export class FormStylePresetController {
  async list(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const organizationId = req.user.organizationId ?? null;
      const presets = await prisma.formStylePreset.findMany({
        where: {
          OR: [
            { organizationId: null },
            ...(organizationId ? [{ organizationId }] : []),
          ],
        },
        orderBy: [{ organizationId: 'asc' }, { name: 'asc' }],
      });
      res.json(presets);
    } catch (error) {
      next(error);
    }
  }

  async create(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const { name, description, style } = req.body;
      if (!name || typeof name !== 'string') {
        throw new AppError('name is required', 400);
      }
      if (!style || typeof style !== 'object') {
        throw new AppError('style is required', 400);
      }

      const isSuperadmin = req.user.role === 'superadmin';
      // Only superadmin can author an official (organizationId: null) preset available
      // to every org; everyone else's saved presets are scoped to their own org.
      const organizationId = isSuperadmin && req.body.official ? null : req.user.organizationId;
      if (!isSuperadmin && !organizationId) {
        throw new AppError('You must belong to an organization to save a style preset', 400);
      }

      const preset = await prisma.formStylePreset.create({
        data: { name, description: description || null, style, organizationId },
      });
      res.status(201).json(preset);
    } catch (error) {
      next(error);
    }
  }

  async remove(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const preset = await prisma.formStylePreset.findUnique({ where: { id: req.params.id } });
      if (!preset) {
        res.status(404).json({ error: 'Preset not found' });
        return;
      }
      const isSuperadmin = req.user.role === 'superadmin';
      const isOwner = preset.organizationId !== null && preset.organizationId === req.user.organizationId;
      if (!isSuperadmin && !isOwner) {
        res.status(403).json({ error: 'You do not have permission to delete this preset' });
        return;
      }
      await prisma.formStylePreset.delete({ where: { id: req.params.id } });
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}

export const formStylePresetController = new FormStylePresetController();
