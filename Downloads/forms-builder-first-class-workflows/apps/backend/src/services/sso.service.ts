import axios from 'axios';
import jwt from 'jsonwebtoken';
import * as crypto from 'crypto';
import { prisma } from '../lib/prisma';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';
import { UserWithoutPassword } from '../types/auth.types';
import { circuitBreakerRegistry } from '../lib/circuit-breaker';

export class SSOService {
  private static oidcDiscoveryBreaker = circuitBreakerRegistry.create('oidc-discovery', {
    failureThreshold: 5,
    successThreshold: 3,
    timeout: 10000,
    resetTimeout: 60000,
  });

  private static oidcTokenBreaker = circuitBreakerRegistry.create('oidc-token', {
    failureThreshold: 3,
    successThreshold: 2,
    timeout: 15000,
    resetTimeout: 60000,
  });

  private static oidcUserInfoBreaker = circuitBreakerRegistry.create('oidc-userinfo', {
    failureThreshold: 3,
    successThreshold: 2,
    timeout: 10000,
    resetTimeout: 60000,
  });

  private get jwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('JWT_SECRET environment variable is not set');
      }
      logger.warn('JWT_SECRET not set, using default dev secret');
      return 'dev-secret-key-for-form-builder-2024';
    }
    return secret;
  }

  private get jwtExpiresIn(): string {
    return process.env.JWT_EXPIRES_IN || '7d';
  }
  
  async getLoginUrl(tenantSlug: string): Promise<string> {
    const tenant = await prisma.tenant.findUnique({
      where: { slug: tenantSlug },
      include: { ssoConfig: true },
    });

    if (!tenant || !tenant.ssoConfig || !tenant.ssoConfig.isEnabled) {
      throw new AppError('SSO not configured or enabled for this tenant', 404);
    }

    const config = tenant.ssoConfig;
    
    let authUrl = config.authorizationUrl;
    if (!authUrl && config.issuerUrl) {
       try {
         const discovery = await SSOService.oidcDiscoveryBreaker.execute(async () => {
           const response = await axios.get(`${config.issuerUrl}/.well-known/openid-configuration`);
           return response.data;
         });
         authUrl = discovery.authorization_endpoint;
       } catch (error) {
         logger.error('Failed to fetch OIDC discovery', { error: error instanceof Error ? error.message : 'Unknown error' });
         throw new AppError('Failed to discover OIDC configuration', 500);
       }
    }

    if (!authUrl) {
       throw new AppError('Authorization URL could not be determined', 500);
    }

    // State includes tenantId to verify on callback
    const state = jwt.sign({ tenantId: tenant.id }, this.jwtSecret, { expiresIn: '10m' });
    
    // Default to localhost:3001/api/auth/sso/callback if API_URL not set
    const apiUrl = process.env.API_URL || 'http://localhost:3001';
    const redirectUri = `${apiUrl}/api/auth/sso/callback`;

    const params = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
    });

    return `${authUrl}?${params.toString()}`;
  }

  async handleCallback(code: string, state: string): Promise<{ user: UserWithoutPassword; token: string }> {
    // Verify state
    let decodedState: any;
    try {
      decodedState = jwt.verify(state, this.jwtSecret);
    } catch (err) {
      throw new AppError('Invalid state parameter', 400);
    }

    const { tenantId } = decodedState;
    const config = await prisma.tenantSSOConfig.findUnique({ where: { tenantId } });

    if (!config) {
      throw new AppError('SSO configuration not found', 404);
    }

    // Token Exchange
    let tokenUrl = config.tokenUrl;
    let userInfoUrl = config.userInfoUrl;

    if ((!tokenUrl || !userInfoUrl) && config.issuerUrl) {
       try {
         const discovery = await SSOService.oidcDiscoveryBreaker.execute(async () => {
           const response = await axios.get(`${config.issuerUrl}/.well-known/openid-configuration`);
           return response.data;
         });
         if (!tokenUrl) tokenUrl = discovery.token_endpoint;
         if (!userInfoUrl) userInfoUrl = discovery.userinfo_endpoint;
       } catch (error) {
         logger.error('Failed to fetch OIDC discovery', { error: error instanceof Error ? error.message : 'Unknown error' });
       }
    }

    if (!tokenUrl) {
       throw new AppError('Token URL could not be determined', 500);
    }

    const apiUrl = process.env.API_URL || 'http://localhost:3001';
    const redirectUri = `${apiUrl}/api/auth/sso/callback`;

    try {
      const tokenResponse = await SSOService.oidcTokenBreaker.execute(async () => {
        const response = await axios.post(tokenUrl, new URLSearchParams({
          client_id: config.clientId,
          client_secret: config.clientSecret,
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
        }), {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        });
        return response.data;
      });

      const { id_token, access_token } = tokenResponse;

      let userInfo: any = {};
      if (id_token) {
        userInfo = jwt.decode(id_token) as any;
      }

      if ((!userInfo || !userInfo.email) && userInfoUrl) {
        const userResponse = await SSOService.oidcUserInfoBreaker.execute(async () => {
          const response = await axios.get(userInfoUrl, {
            headers: { Authorization: `Bearer ${access_token}` }
          });
          return response.data;
        });
        userInfo = { ...userInfo, ...userResponse };
      }

      if (!userInfo || !userInfo.email) {
        throw new AppError('Could not retrieve user email from IDP', 500);
      }

      // Find or Create User
      let user = await prisma.user.findUnique({ where: { email: userInfo.email } });
      
      if (!user) {
          // Auto-provision User
          const bcrypt = await import('bcryptjs');
          const randomPassword = crypto.randomBytes(24).toString('base64url');
          const hashedPassword = await bcrypt.hash(randomPassword, 10);
          
          const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
          
          user = await prisma.user.create({
              data: {
                  email: userInfo.email,
                  name: userInfo.name || userInfo.email.split('@')[0],
                  password: hashedPassword,
                  isActive: true,
                  organizationId: tenant?.organizationId // Link to same org as tenant
              }
          });
      }

      // Ensure user is member of tenant
      const membership = await prisma.tenantMember.findUnique({
          where: {
              userId_tenantId: {
                  userId: user.id,
                  tenantId
              }
          }
      });

      if (!membership) {
          await prisma.tenantMember.create({
              data: {
                  userId: user.id,
                  tenantId,
                  role: 'member'
              }
          });
      }

      // Generate internal JWT
      const payload = {
        userId: user.id,
        email: user.email,
        role: user.role,
        organizationId: user.organizationId,
      };
      
      const internalToken = jwt.sign(payload, this.jwtSecret, {
        expiresIn: this.jwtExpiresIn as any,
      });

      const userWithoutPassword: UserWithoutPassword = {
        id: user.id,
        email: user.email,
        name: user.name || undefined,
        role: user.role,
        isActive: user.isActive,
        organizationId: user.organizationId,
        // @ts-ignore
        language: user.language,
        timezone: user.timezone,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      };

      return {
          user: userWithoutPassword,
          token: internalToken
      };

    } catch (error: any) {
      logger.error('SSO Callback failed', error.response?.data || error.message);
      throw new AppError('SSO Authentication failed', 401);
    }
  }
}

export const ssoService = new SSOService();
