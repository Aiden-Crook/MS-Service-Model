import { Request, Response, NextFunction } from 'express';
import { AuditService } from '../services/audit.service';

const SENSITIVE_FIELDS = ['password', 'token', 'secret', 'authorization', 'apiKey'];

const sanitize = (obj: any): any => {
  if (!obj) return obj;
  if (typeof obj !== 'object') return obj;
  
  if (Array.isArray(obj)) {
    return obj.map(sanitize);
  }

  const newObj = { ...obj };
  for (const key in newObj) {
    if (SENSITIVE_FIELDS.some(field => key.toLowerCase().includes(field))) {
      newObj[key] = '[REDACTED]';
    } else if (typeof newObj[key] === 'object') {
      newObj[key] = sanitize(newObj[key]);
    }
  }
  return newObj;
};

export const auditMiddleware = (entityName?: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const originalSend = res.send;
    let responseBody: any;

    // Override res.send to capture response body (useful for getting created IDs)
    res.send = function (body) {
        responseBody = body;
        return originalSend.apply(this, arguments as any);
    };

    res.on('finish', () => {
        // Ensure user is authenticated and belongs to an organization
        // req.user is populated by authMiddleware
        const user = req.user;
        const organizationId = user?.organizationId;

        // If no organization, we can't track per organization
        if (!organizationId) return;

        // Skip GET requests to reduce noise, focus on state changes
        if (req.method === 'GET') return;

        const action = req.method;
        // Infer entity from URL if not provided (e.g., /api/forms -> Forms)
        const entity = entityName || req.baseUrl.split('/').filter(Boolean).pop() || 'Unknown';

        let entityId = req.params.id;
        // Try to extract ID from response body for POST requests
        if (!entityId && req.method === 'POST' && responseBody) {
            try {
                const parsed = typeof responseBody === 'string' ? JSON.parse(responseBody) : responseBody;
                entityId = parsed.id || parsed.data?.id;
            } catch (e) {
                // ignore
            }
        }

        AuditService.log({
            action,
            entity,
            entityId,
            details: {
                path: req.originalUrl,
                statusCode: res.statusCode,
                query: req.query,
                body: sanitize(req.body),
            },
            userId: user?.userId,
            organizationId,
            ipAddress: req.ip || (req.headers['x-forwarded-for'] as string),
            userAgent: req.headers['user-agent'],
        });
    });

    next();
  };
};
