import { Response } from 'express';

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

/**
 * Standardized API response helpers
 * Use these to ensure consistent response patterns across all endpoints
 */
export class ApiResponseHelper {
  /**
   * Send a successful response with data
   */
  static success<T>(res: Response, data: T, statusCode: number = 200): Response {
    return res.status(statusCode).json({
      success: true,
      data,
    } as ApiResponse<T>);
  }

  /**
   * Send a successful response with a message (no data)
   */
  static successMessage(res: Response, message: string, statusCode: number = 200): Response {
    return res.status(statusCode).json({
      success: true,
      message,
    } as ApiResponse);
  }

  /**
   * Send an error response
   */
  static error(res: Response, error: string, statusCode: number = 400): Response {
    return res.status(statusCode).json({
      success: false,
      error,
    } as ApiResponse);
  }

  /**
   * Send a not found error
   */
  static notFound(res: Response, resource: string = 'Resource'): Response {
    return res.status(404).json({
      success: false,
      error: `${resource} not found`,
    } as ApiResponse);
  }

  /**
   * Send an unauthorized error
   */
  static unauthorized(res: Response, message: string = 'Unauthorized'): Response {
    return res.status(401).json({
      success: false,
      error: message,
    } as ApiResponse);
  }

  /**
   * Send a forbidden error
   */
  static forbidden(res: Response, message: string = 'Forbidden'): Response {
    return res.status(403).json({
      success: false,
      error: message,
    } as ApiResponse);
  }

  /**
   * Send a server error
   */
  static serverError(res: Response, message: string = 'Internal server error'): Response {
    return res.status(500).json({
      success: false,
      error: message,
    } as ApiResponse);
  }
}
