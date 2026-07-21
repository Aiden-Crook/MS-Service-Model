import { Request, Response, NextFunction } from 'express';
import { ssoService } from '../services/sso.service';
import { AppError } from '../utils/AppError';

export class SSOController {
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const { slug } = req.query;
      if (!slug || typeof slug !== 'string') {
        throw new AppError('Tenant slug is required', 400);
      }

      const url = await ssoService.getLoginUrl(slug);
      res.redirect(url);
    } catch (error) {
      next(error);
    }
  }

  async callback(req: Request, res: Response, next: NextFunction) {
    try {
      const { code, state } = req.query;
      
      if (!code || typeof code !== 'string' || !state || typeof state !== 'string') {
        throw new AppError('Invalid callback parameters', 400);
      }

      const { token } = await ssoService.handleCallback(code, state);

      // Redirect to frontend with token
      // In production, consider using HttpOnly cookies or a temporary code exchange pattern
      const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';
      res.redirect(`${clientUrl}/auth/sso/callback?token=${token}`);
    } catch (error) {
        const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';
        res.redirect(`${clientUrl}/auth/login?error=sso_failed`);
    }
  }
}

export const ssoController = new SSOController();
