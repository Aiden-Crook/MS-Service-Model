import { Request, Response, NextFunction } from 'express';
import { logger } from './logger';
import { AuthService } from '../services/auth.service';

export interface AuthenticatedRequest extends Request {
  id?: string;
  userId?: string;
  tenantId?: string;
  user?: any;
}

export class MiddlewareHelpers {
  static asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) {
    return (req: Request, res: Response, next: NextFunction) => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };
  }

  static notFoundHandler(req: Request, res: Response): void {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: `Route ${req.method} ${req.path} not found`,
      },
    });
  }

  static errorHandler(
    err: Error,
    req: Request,
    res: Response,
    next: NextFunction
  ): void {
    logger.error('Unhandled error', err, {
      method: req.method,
      path: req.path,
      body: req.body,
      query: req.query,
      params: req.params,
    });

    const statusCode = (err as any).statusCode || 500;
    const message = err.message || 'Internal server error';

    res.status(statusCode).json({
      success: false,
      error: {
        code: (err as any).code || 'INTERNAL_SERVER_ERROR',
        message,
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
      },
    });
  }

  static validateRequest(schema: {
    body?: any;
    query?: any;
    params?: any;
  }) {
    return (req: Request, res: Response, next: NextFunction): void => {
      const errors: Array<{ field: string; message: string }> = [];

      if (schema.body) {
        const bodyResult = schema.body.safeParse(req.body);
        if (!bodyResult.success) {
          bodyResult.error.errors.forEach((err: any) => {
            errors.push({
              field: err.path.join('.'),
              message: err.message,
            });
          });
        } else {
          req.body = bodyResult.data;
        }
      }

      if (schema.query) {
        const queryResult = schema.query.safeParse(req.query);
        if (!queryResult.success) {
          queryResult.error.errors.forEach((err: any) => {
            errors.push({
              field: `query.${err.path.join('.')}`,
              message: err.message,
            });
          });
        } else {
          req.query = queryResult.data;
        }
      }

      if (schema.params) {
        const paramsResult = schema.params.safeParse(req.params);
        if (!paramsResult.success) {
          paramsResult.error.errors.forEach((err: any) => {
            errors.push({
              field: `params.${err.path.join('.')}`,
              message: err.message,
            });
          });
        } else {
          req.params = paramsResult.data;
        }
      }

      if (errors.length > 0) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Request validation failed',
            details: { errors },
          },
        });
        return;
      }

      next();
    };
  }

  static requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
        },
      });
      return;
    }

    const token = authHeader.substring(7);

    try {
      const authService = new AuthService();
      const decoded = authService.verifyToken(token);
      req.userId = decoded.userId;
      req.user = decoded;
      next();
    } catch (error) {
      logger.warn('Invalid authentication token', error);
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'Invalid or expired token',
        },
      });
    }
  }

  static requireRoles(...roles: string[]) {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
          },
        });
        return;
      }

      if (!roles.includes(req.user.role)) {
        res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Insufficient permissions',
          },
        });
        return;
      }

      next();
    };
  }

  static requireTenant(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    if (!req.tenantId) {
      res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_TENANT',
          message: 'Tenant context required',
        },
      });
      return;
    }

    next();
  }

  static rateLimit(options: {
    windowMs: number;
    max: number;
    keyGenerator?: (req: Request) => string;
    skipSuccessfulRequests?: boolean;
    skipFailedRequests?: boolean;
  }) {
    const requests = new Map<string, { count: number; resetTime: number }>();

    return (req: Request, res: Response, next: NextFunction): void => {
      const key = options.keyGenerator
        ? options.keyGenerator(req)
        : req.ip || 'unknown';

      const now = Date.now();
      const windowStart = now - options.windowMs;

      let requestData = requests.get(key);

      if (!requestData || requestData.resetTime < now) {
        requestData = {
          count: 0,
          resetTime: now + options.windowMs,
        };
        requests.set(key, requestData);
      }

      requestData.count++;

      const resetTime = requestData.resetTime;
      const remaining = Math.max(0, options.max - requestData.count);

      res.setHeader('X-RateLimit-Limit', options.max);
      res.setHeader('X-RateLimit-Remaining', remaining);
      res.setHeader('X-RateLimit-Reset', new Date(resetTime).toISOString());

      if (requestData.count > options.max) {
        logger.warn(`Rate limit exceeded for key: ${key}`, {
          path: req.path,
          method: req.method,
          count: requestData.count,
          limit: options.max
        });
        res.status(429).json({
          success: false,
          error: {
            code: 'TOO_MANY_REQUESTS',
            message: 'Rate limit exceeded',
            details: {
              retryAfter: Math.ceil((resetTime - now) / 1000),
            },
          },
        });
        return;
      }

      const originalJson = res.json.bind(res);
      res.json = function (data: any) {
        const isSuccess = data.success !== false;
        const shouldSkip =
          (options.skipSuccessfulRequests && isSuccess) ||
          (options.skipFailedRequests && !isSuccess);

        if (shouldSkip && requestData) {
          requestData.count--;
        }

        return originalJson(data);
      };

      next();
    };
  }

  static cors(options?: {
    origin?: string | string[] | ((origin: string) => boolean);
    methods?: string[];
    allowedHeaders?: string[];
    exposedHeaders?: string[];
    credentials?: boolean;
    maxAge?: number;
  }) {
    const defaultOrigin = '*';
    const defaultMethods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];
    const defaultHeaders = ['Content-Type', 'Authorization'];

    return (req: Request, res: Response, next: NextFunction): void => {
      const origin = req.headers.origin;

      let allowOrigin = defaultOrigin;

      if (options?.origin) {
        if (typeof options.origin === 'string') {
          allowOrigin = options.origin;
        } else if (Array.isArray(options.origin)) {
          allowOrigin = options.origin.includes(origin || '') ? origin || defaultOrigin : defaultOrigin;
        } else if (typeof options.origin === 'function') {
          allowOrigin = options.origin(origin || '') ? origin || defaultOrigin : defaultOrigin;
        }
      }

      res.setHeader('Access-Control-Allow-Origin', allowOrigin);

      if (options?.credentials) {
        res.setHeader('Access-Control-Allow-Credentials', 'true');
      }

      res.setHeader(
        'Access-Control-Allow-Methods',
        (options?.methods || defaultMethods).join(', ')
      );

      res.setHeader(
        'Access-Control-Allow-Headers',
        (options?.allowedHeaders || defaultHeaders).join(', ')
      );

      if (options?.exposedHeaders) {
        res.setHeader('Access-Control-Expose-Headers', options.exposedHeaders.join(', '));
      }

      if (options?.maxAge) {
        res.setHeader('Access-Control-Max-Age', options.maxAge.toString());
      }

      if (req.method === 'OPTIONS') {
        res.sendStatus(204);
        return;
      }

      next();
    };
  }

  static requestId(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    req.id = (req.headers['x-request-id'] as string) || this.generateId();
    res.setHeader('X-Request-Id', req.id);
    next();
  }

  static requestLogger(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    const startTime = Date.now();

    res.on('finish', () => {
      const duration = Date.now() - startTime;
      const { method, path, headers } = req;
      const { statusCode } = res;

      const level = statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info';

      logger[level]('HTTP Request', {
        method,
        path,
        statusCode,
        duration,
        requestId: headers['x-request-id'] as string | undefined,
      });
    });

    next();
  }

  static timeout(ms: number) {
    return (req: Request, res: Response, next: NextFunction): void => {
      const timeoutId = setTimeout(() => {
        if (!res.headersSent) {
          res.status(504).json({
            success: false,
            error: {
              code: 'REQUEST_TIMEOUT',
              message: 'Request timeout',
            },
          });
        }
      }, ms);

      res.on('finish', () => {
        clearTimeout(timeoutId);
      });

      next();
    };
  }

  static bodyParser(options?: {
    limit?: string;
    verify?: (req: Request, res: Response, buffer: Buffer) => void;
  }) {
    return (req: Request, res: Response, next: NextFunction): void => {
      const contentType = req.headers['content-type'] || '';

      if (!contentType.includes('application/json')) {
        return next();
      }

      let data = '';

      req.on('data', (chunk) => {
        data += chunk.toString();
      });

      req.on('end', () => {
        try {
          if (data) {
            req.body = JSON.parse(data);
          }
          next();
        } catch (error) {
          res.status(400).json({
            success: false,
            error: {
              code: 'INVALID_JSON',
              message: 'Invalid JSON in request body',
            },
          });
        }
      });
    };
  }

  private static generateId(): string {
    return Math.random().toString(36).substring(2, 15);
  }
}

export default MiddlewareHelpers;
