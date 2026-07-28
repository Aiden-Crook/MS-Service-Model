import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';
import { logger } from '../utils/logger';

export const tenantMiddleware = async (req: Request, res: Response, next: NextFunction) => {
  const host = req.headers.host;
  if (!host) {
    return next();
  }

  // Get base domain from environment or default
  const frontendUrl = process.env.FRONTEND_URL || 'https://quokkaforms.com';
  const baseDomain = new URL(frontendUrl).hostname;
  const aidenDomain = 'aidencrook.com';
  
  // Clean host (remove port)
  const hostname = host.split(':')[0];
  
  let subdomain = '';

  console.log(`[TenantMiddleware] host: ${host}, hostname: ${hostname}`);

  if (hostname === 'localhost' || hostname === '127.0.0.1') {
      // Localhost handling is tricky without a subdomain setup (e.g. tenant.localhost)
      // We'll skip for plain localhost, but support tenant.localhost if configured in hosts file
      const parts = hostname.split('.');
      if (parts.length > 1) {
          subdomain = parts[0];
      }
  } else if (hostname.endsWith(baseDomain) || hostname.endsWith(aidenDomain)) {
      // Check if it's a subdomain of the base domain or aidenDomain
      const domainToMatch = hostname.endsWith(aidenDomain) ? aidenDomain : baseDomain;
      if (hostname !== domainToMatch) {
          // Extract subdomain
          const parts = hostname.replace(`.${domainToMatch}`, '').split('.');
          subdomain = parts[parts.length - 1]; // Take the last part before domain
      }
  } else {
      // Custom domain handling (CNAME)
      // If the host doesn't match base domain, it might be a custom domain mapped to a tenant
      try {
        const tenant = await prisma.tenant.findUnique({
            where: { customDomain: hostname },
            select: { id: true }
        });

        if (tenant) {
            req.tenantId = tenant.id;
            return next();
        }
      } catch (error) {
          logger.error('Error resolving custom domain:', error);
      }
  }

  // Ignore common subdomains
  if (['www', 'api', 'app', 'forms', 'admin'].includes(subdomain)) {
      return next();
  }

  if (subdomain) {
    console.log(`[TenantMiddleware] subdomain found: ${subdomain}`);
    try {
      const tenant = await prisma.tenant.findUnique({
        where: { slug: subdomain },
        select: { id: true }
      });

      if (tenant) {
        req.tenantId = tenant.id;
      }
    } catch (error) {
      logger.error('Error fetching tenant from subdomain:', error);
    }
  }

  // Fallback for local development only if no tenant found. aidencrook.com is a real,
  // live-hosted domain for this app (see API_BASE_URL in the frontend), not a dev/demo
  // placeholder - it deliberately does NOT get this silent "guess the first tenant"
  // fallback, same as any other real production domain would not.
  if (!req.tenantId && (process.env.NODE_ENV === 'development' || hostname === 'localhost')) {
    try {
      const firstTenant = await prisma.tenant.findFirst({
        select: { id: true }
      });
      if (firstTenant) {
        console.log(`[TenantMiddleware] Falling back to first tenant: ${firstTenant.id}`);
        req.tenantId = firstTenant.id;
      }
    } catch (error) {
      logger.error('Error fetching fallback tenant:', error);
    }
  }

  next();
};
