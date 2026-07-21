import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

export interface ApiError extends Error {
  statusCode?: number;
  isOperational?: boolean;
}

export const errorHandler = (
  err: ApiError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  let error = { ...err };
  error.message = err.message;

  // Log error
  logger.error(`Error ${err.statusCode || 500}: ${err.message}`, {
    url: req.url,
    method: req.method,
    stack: err.stack
  });

  // Prisma Client Known Request Error (e.g., unique constraint, foreign key violations)
  if (err.name === 'PrismaClientKnownRequestError') {
    const prismaError = err as any;
    
    // Unique constraint violation
    if (prismaError.code === 'P2002') {
      const fields = prismaError.meta?.target?.join(', ') || 'field';
      const message = `Duplicate value for ${fields}`;
      error = { ...error, message, statusCode: 400 };
    }
    // Foreign key constraint violation
    else if (prismaError.code === 'P2003') {
      const message = 'Related record not found';
      error = { ...error, message, statusCode: 400 };
    }
    // Record not found
    else if (prismaError.code === 'P2025') {
      const message = 'Resource not found';
      error = { ...error, message, statusCode: 404 };
    }
    // Invalid ID format
    else if (prismaError.code === 'P2023') {
      const message = 'Invalid ID format';
      error = { ...error, message, statusCode: 400 };
    }
    else {
      const message = 'Database operation failed';
      error = { ...error, message, statusCode: 400 };
    }
  }

  // Prisma Client Validation Error
  if (err.name === 'PrismaClientValidationError') {
    const message = 'Invalid data provided';
    error = { ...error, message, statusCode: 400 };
  }

  // Prisma Client Initialization Error
  if (err.name === 'PrismaClientInitializationError') {
    const message = `Database connection failed: ${err.message}`;
    error = { ...error, message, statusCode: 503 };
  }

  const statusCode = error.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    error: error.message || 'Server Error',
    ...(process.env.NODE_ENV === 'development' && { 
      stack: err.stack,
      details: err.message,
      name: err.name,
      code: (err as any).code
    })
  });
};
