import { Request, Response, NextFunction } from 'express';
import { FeatureService } from '../services/feature.service';
import { AppError } from '../utils/AppError';
import { AuthenticatedRequest } from '../types/auth.types';

export class FeatureController {
  private featureService = new FeatureService();

  /**
   * Get all available features (Super Admin)
   */
  async getAll(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const features = await this.featureService.getAllFeatures();
      res.status(200).json({
        status: 'success',
        data: { features },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get features for an organization
   */
  async getByOrganization(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { organizationId } = req.params;
      const user = req.user;

      // Security check: Users can only view features for their own organization
      // unless they're a superadmin
      if (user?.role !== 'superadmin' && user?.organizationId !== organizationId) {
        return next(new AppError('You can only view features for your own organization', 403));
      }

      const features = await this.featureService.getOrganizationFeatures(organizationId);
      res.status(200).json({
        status: 'success',
        data: { features },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update features for an organization (Super Admin / Org Admin)
   */
  async updateOrganizationFeatures(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { organizationId } = req.params;
      const { featureKeys } = req.body;

      if (!Array.isArray(featureKeys)) {
        return next(new AppError('featureKeys must be an array of strings', 400));
      }

      const features = await this.featureService.updateOrganizationFeatures(organizationId, featureKeys);
      res.status(200).json({
        status: 'success',
        data: { features },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Log feature usage
   */
  async logUsage(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { featureKey, action, metadata } = req.body;
      const user = req.user;

      if (!featureKey) {
        return next(new AppError('featureKey is required', 400));
      }

      if (!user?.organizationId) {
        return next(new AppError('User must belong to an organization to log feature usage', 400));
      }

      await this.featureService.logUsage({
        featureKey,
        organizationId: user.organizationId,
        userId: user.userId,
        action,
        metadata,
      });

      res.status(200).json({
        status: 'success',
        message: 'Feature usage logged',
      });
    } catch (error) {
      next(error);
    }
  }
}
