import { Request, Response } from 'express';
import { ApiResponse, ApiError, PaginationMeta, PaginatedResponse } from '../types/api.types';
import { logger } from './logger';

export class ApiHelpers {
  static success<T>(res: Response, data: T, statusCode: number = 200): Response {
    const response: ApiResponse<T> = {
      success: true,
      data,
      meta: {
        timestamp: new Date().toISOString(),
        requestId: (res.req as any).id || 'unknown',
      },
    };

    return res.status(statusCode).json(response);
  }

  static created<T>(res: Response, data: T): Response {
    return this.success(res, data, 201);
  }

  static noContent(res: Response): Response {
    return res.status(204).send();
  }

  static error(
    res: Response,
    code: string,
    message: string,
    statusCode: number = 500,
    details?: Record<string, any>
  ): Response {
    const error: ApiError = {
      code,
      message,
      ...(details && { details }),
      ...(process.env.NODE_ENV === 'development' && { stack: new Error().stack }),
    };

    const response: ApiResponse = {
      success: false,
      error,
      meta: {
        timestamp: new Date().toISOString(),
        requestId: (res.req as any).id || 'unknown',
      },
    };

    logger.error('API Error', new Error(message), {
      code,
      statusCode,
      details,
      requestId: (res.req as any).id,
    });

    return res.status(statusCode).json(response);
  }

  static badRequest(
    res: Response,
    message: string = 'Bad request',
    details?: Record<string, any>
  ): Response {
    return this.error(res, 'BAD_REQUEST', message, 400, details);
  }

  static unauthorized(
    res: Response,
    message: string = 'Unauthorized'
  ): Response {
    return this.error(res, 'UNAUTHORIZED', message, 401);
  }

  static forbidden(
    res: Response,
    message: string = 'Forbidden'
  ): Response {
    return this.error(res, 'FORBIDDEN', message, 403);
  }

  static notFound(
    res: Response,
    message: string = 'Resource not found'
  ): Response {
    return this.error(res, 'NOT_FOUND', message, 404);
  }

  static conflict(
    res: Response,
    message: string = 'Resource conflict',
    details?: Record<string, any>
  ): Response {
    return this.error(res, 'CONFLICT', message, 409, details);
  }

  static validationError(
    res: Response,
    message: string = 'Validation failed',
    details?: Record<string, any>
  ): Response {
    return this.error(res, 'VALIDATION_ERROR', message, 400, details);
  }

  static serverError(
    res: Response,
    message: string = 'Internal server error'
  ): Response {
    return this.error(res, 'INTERNAL_SERVER_ERROR', message, 500);
  }

  static serviceUnavailable(
    res: Response,
    message: string = 'Service unavailable'
  ): Response {
    return this.error(res, 'SERVICE_UNAVAILABLE', message, 503);
  }

  static paginated<T>(
    res: Response,
    data: T[],
    pagination: PaginationMeta,
    statusCode: number = 200
  ): Response {
    const response: PaginatedResponse<T> = {
      success: true,
      data,
      pagination,
      meta: {
        timestamp: new Date().toISOString(),
        requestId: (res.req as any).id || 'unknown',
      },
    };

    return res.status(statusCode).json(response);
  }

  static async tryAsync<T>(
    fn: () => Promise<T>,
    errorHandler?: (error: Error) => ApiResponse
  ): Promise<{ data?: T; error?: ApiResponse }> {
    try {
      const data = await fn();
      return { data };
    } catch (error) {
      if (errorHandler) {
        return { error: errorHandler(error as Error) };
      }

      logger.error('Async operation failed', error);
      return {
        error: {
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: 'An unexpected error occurred',
          },
          meta: {
            timestamp: new Date().toISOString(),
            requestId: 'unknown',
          },
        },
      };
    }
  }

  static async wrapAsync<T>(
    res: Response,
    fn: () => Promise<T>,
    options?: {
      successCode?: number;
      errorMessage?: string;
    }
  ): Promise<Response> {
    const result = await this.tryAsync(fn);

    if (result.error) {
      return res.status(500).json(result.error);
    }

    return this.success(res, result.data, options?.successCode || 200);
  }

  static extractPagination(req: Request): { page: number; limit: number; skip: number } {
    const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || '10', 10)));
    const skip = (page - 1) * limit;

    return { page, limit, skip };
  }

  static createPaginationMeta(
    page: number,
    limit: number,
    total: number
  ): PaginationMeta {
    const totalPages = Math.ceil(total / limit);

    return {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrevious: page > 1,
    };
  }

  static extractSort(req: Request): { sortBy?: string; sortOrder: 'asc' | 'desc' } {
    const sortBy = req.query.sortBy as string;
    const sortOrder = (req.query.sortOrder as string) === 'desc' ? 'desc' : 'asc';

    return { sortBy, sortOrder };
  }

  static extractFilters(req: Request, allowedFields: string[]): Record<string, any> {
    const filters: Record<string, any> = {};

    allowedFields.forEach((field) => {
      const value = req.query[field];
      if (value !== undefined && value !== '') {
        filters[field] = value;
      }
    });

    return filters;
  }

  static extractSearch(req: Request): { search?: string } {
    const search = req.query.search as string;
    return search ? { search } : {};
  }

  static extractDateRange(req: Request): {
    fromDate?: Date;
    toDate?: Date;
  } {
    const result: { fromDate?: Date; toDate?: Date } = {};

    if (req.query.from) {
      const fromDate = new Date(req.query.from as string);
      if (!isNaN(fromDate.getTime())) {
        result.fromDate = fromDate;
      }
    }

    if (req.query.to) {
      const toDate = new Date(req.query.to as string);
      if (!isNaN(toDate.getTime())) {
        result.toDate = toDate;
      }
    }

    return result;
  }

  static extractIds(req: Request): { id?: string; ids?: string[] } {
    const result: { id?: string; ids?: string[] } = {};

    const id = req.query.id as string;
    if (id) {
      result.id = id;
    }

    const ids = req.query.ids as string;
    if (ids) {
      result.ids = ids.split(',').map((id) => id.trim());
    }

    return result;
  }

  static getClientIp(req: Request): string {
    return (
      (req.headers['x-forwarded-for'] as string)?.split(',')[0] ||
      (req.headers['x-real-ip'] as string) ||
      req.socket.remoteAddress ||
      'unknown'
    );
  }

  static getUserAgent(req: Request): string {
    return (req.headers['user-agent'] as string) || 'unknown';
  }

  static getReferer(req: Request): string | undefined {
    return req.headers.referer as string;
  }

  static isSecure(req: Request): boolean {
    return (
      req.secure ||
      req.protocol === 'https' ||
      (req.headers['x-forwarded-proto'] as string) === 'https'
    );
  }

  static async asyncMap<T, R>(
    items: T[],
    mapper: (item: T, index: number) => Promise<R>
  ): Promise<R[]> {
    return Promise.all(items.map(mapper));
  }

  static async asyncFilter<T>(
    items: T[],
    predicate: (item: T) => Promise<boolean>
  ): Promise<T[]> {
    const results = await Promise.all(
      items.map(async (item) => ({ item, passes: await predicate(item) }))
    );

    return results.filter((result) => result.passes).map((result) => result.item);
  }

  static async asyncReduce<T, R>(
    items: T[],
    reducer: (accumulator: R, item: T, index: number) => Promise<R>,
    initialValue: R
  ): Promise<R> {
    let accumulator = initialValue;

    for (let i = 0; i < items.length; i++) {
      accumulator = await reducer(accumulator, items[i], i);
    }

    return accumulator;
  }

  static chunk<T>(array: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }

  static async asyncChunk<T, R>(
    array: T[],
    chunkSize: number,
    processor: (chunk: T[]) => Promise<R[]>
  ): Promise<R[]> {
    const chunks = this.chunk(array, chunkSize);
    const results = await Promise.all(chunks.map(processor));
    return results.flat();
  }

  static retry<T>(
    fn: () => Promise<T>,
    maxAttempts: number = 3,
    delay: number = 1000
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      let attempt = 0;

      const tryAgain = () => {
        attempt++;
        fn()
          .then(resolve)
          .catch((error) => {
            if (attempt < maxAttempts) {
              setTimeout(tryAgain, delay);
            } else {
              reject(error);
            }
          });
      };

      tryAgain();
    });
  }

  static withTimeout<T>(
    promise: Promise<T>,
    timeoutMs: number,
    timeoutMessage: string = 'Operation timed out'
  ): Promise<T> {
    return Promise.race([
      promise,
      new Promise<T>((_, reject) =>
        setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs)
      ),
    ]);
  }

  static memoize<T extends (...args: any[]) => any>(
    fn: T,
    keyGenerator?: (...args: Parameters<T>) => string
  ): T {
    const cache = new Map<string, ReturnType<T>>();

    return ((...args: Parameters<T>) => {
      const key = keyGenerator ? keyGenerator(...args) : JSON.stringify(args);

      if (cache.has(key)) {
        return cache.get(key);
      }

      const result = fn(...args);
      cache.set(key, result);
      return result;
    }) as T;
  }

  static debounce<T extends (...args: any[]) => any>(
    fn: T,
    delay: number
  ): (...args: Parameters<T>) => void {
    let timeoutId: NodeJS.Timeout;

    return (...args: Parameters<T>) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => fn(...args), delay);
    };
  }

  static throttle<T extends (...args: any[]) => any>(
    fn: T,
    limit: number
  ): (...args: Parameters<T>) => void {
    let inThrottle: boolean;

    return (...args: Parameters<T>) => {
      if (!inThrottle) {
        fn(...args);
        inThrottle = true;
        setTimeout(() => (inThrottle = false), limit);
      }
    };
  }
}

export default ApiHelpers;
