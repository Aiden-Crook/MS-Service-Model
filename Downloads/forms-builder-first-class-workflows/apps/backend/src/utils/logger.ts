import * as Sentry from '@sentry/node';

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

interface LogMetadata {
  correlationId?: string;
  userId?: string;
  tenantId?: string;
  requestId?: string;
  [key: string]: any;
}

interface LogEntry {
  timestamp: string;
  level: string;
  message: string;
  metadata?: LogMetadata;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

class Logger {
  private currentLevel: LogLevel;
  private isProduction: boolean;

  constructor() {
    this.currentLevel = this.getLogLevelFromEnv();
    this.isProduction = process.env.NODE_ENV === 'production';
    this.initSentry();
  }

  private initSentry(): void {
    if (this.isProduction && process.env.SENTRY_DSN) {
      Sentry.init({
        dsn: process.env.SENTRY_DSN,
        environment: process.env.NODE_ENV,
        tracesSampleRate: 1.0,
      });
      console.log('Sentry initialized for error tracking');
    }
  }

  private getLogLevelFromEnv(): LogLevel {
    const envLevel = process.env.LOG_LEVEL?.toUpperCase();
    switch (envLevel) {
      case 'DEBUG':
        return LogLevel.DEBUG;
      case 'INFO':
        return LogLevel.INFO;
      case 'WARN':
        return LogLevel.WARN;
      case 'ERROR':
        return LogLevel.ERROR;
      default:
        return this.isProduction ? LogLevel.INFO : LogLevel.DEBUG;
    }
  }

  private shouldLog(level: LogLevel): boolean {
    return level >= this.currentLevel;
  }

  private formatMessage(entry: LogEntry): string {
    if (this.isProduction) {
      return JSON.stringify(entry);
    }

    const levelColors = {
      DEBUG: '\x1b[36m',
      INFO: '\x1b[32m',
      WARN: '\x1b[33m',
      ERROR: '\x1b[31m',
    };

    const resetColor = '\x1b[0m';
    const color = levelColors[entry.level as keyof typeof levelColors] || '';

    let message = `${color}[${entry.level}]${resetColor} ${entry.timestamp} - ${entry.message}`;

    if (entry.metadata) {
      const metaStr = Object.entries(entry.metadata)
        .filter(([_, value]) => value !== undefined)
        .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
        .join(' ');
      if (metaStr) {
        message += ` | ${metaStr}`;
      }
    }

    if (entry.error) {
      message += `\n  Error: ${entry.error.name}: ${entry.error.message}`;
      if (entry.error.stack && this.currentLevel === LogLevel.DEBUG) {
        message += `\n  Stack: ${entry.error.stack}`;
      }
    }

    return message;
  }

  private createLogEntry(level: string, message: string, metadata?: LogMetadata, error?: Error): LogEntry {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
    };

    if (metadata && Object.keys(metadata).length > 0) {
      entry.metadata = metadata;
    }

    if (error) {
      entry.error = {
        name: error.name,
        message: error.message,
        stack: error.stack,
      };
    }

    return entry;
  }

  debug(message: string, metadata?: LogMetadata): void {
    if (!this.shouldLog(LogLevel.DEBUG)) return;

    const entry = this.createLogEntry('DEBUG', message, metadata);
    console.log(this.formatMessage(entry));
  }

  info(message: string, metadata?: LogMetadata): void {
    if (!this.shouldLog(LogLevel.INFO)) return;

    const entry = this.createLogEntry('INFO', message, metadata);
    console.log(this.formatMessage(entry));
  }

  warn(message: string, error?: Error | any, metadata?: LogMetadata): void {
    if (!this.shouldLog(LogLevel.WARN)) return;

    const normalizedError = error instanceof Error ? error : error ? new Error(String(error)) : undefined;
    const entry = this.createLogEntry('WARN', message, metadata, normalizedError);
    console.warn(this.formatMessage(entry));

    if (this.isProduction && normalizedError) {
      Sentry.captureException(normalizedError, {
        level: 'warning',
        extra: metadata,
        tags: { context: message }
      });
    }
  }

  error(message: string, error?: Error | any, metadata?: LogMetadata): void {
    if (!this.shouldLog(LogLevel.ERROR)) return;

    const normalizedError = error instanceof Error ? error : error ? new Error(String(error)) : undefined;
    const entry = this.createLogEntry('ERROR', message, metadata, normalizedError);
    console.error(this.formatMessage(entry));

    if (this.isProduction && normalizedError) {
      Sentry.captureException(normalizedError, {
        level: 'error',
        extra: metadata,
        tags: { context: message }
      });
    }
  }

  createChildLogger(metadata: LogMetadata): Logger {
    const child = new Logger();
    const originalDebug = child.debug.bind(child);
    const originalInfo = child.info.bind(child);
    const originalWarn = child.warn.bind(child);
    const originalError = child.error.bind(child);

    child.debug = (message: string, additionalMetadata?: LogMetadata) => {
      originalDebug(message, { ...metadata, ...additionalMetadata });
    };

    child.info = (message: string, additionalMetadata?: LogMetadata) => {
      originalInfo(message, { ...metadata, ...additionalMetadata });
    };

    child.warn = (message: string, error?: Error | any, additionalMetadata?: LogMetadata) => {
      originalWarn(message, error, { ...metadata, ...additionalMetadata });
    };

    child.error = (message: string, error?: Error | any, additionalMetadata?: LogMetadata) => {
      originalError(message, error, { ...metadata, ...additionalMetadata });
    };

    return child;
  }

  setLevel(level: LogLevel): void {
    this.currentLevel = level;
  }
}

export const logger = new Logger();

export default logger;
