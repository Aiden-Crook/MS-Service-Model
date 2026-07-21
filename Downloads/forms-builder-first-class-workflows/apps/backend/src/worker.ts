import { Worker } from 'bullmq';
import { logger } from './utils/logger';
import { prisma } from './lib/prisma';
import { connection } from './lib/queue';
import { processors } from './jobs/job-processors';
import { AppError } from './utils/AppError';
import { healthChecker } from './lib/health-check';
import {
  EMAIL_QUEUE_NAME,
  IMAGE_QUEUE_NAME,
  WORKFLOW_QUEUE_NAME,
  EXPORT_QUEUE_NAME
} from './jobs/job.types';

export { healthChecker };

const WORKER_CONCURRENCY = parseInt(process.env.WORKER_CONCURRENCY || '5');

const workers: Worker[] = [];

async function gracefulShutdown(signal: string): Promise<void> {
  logger.info(`Received ${signal}, initiating graceful shutdown...`);

  try {
    logger.info('Closing workers...');
    await Promise.all(workers.map(worker => worker.close()));

    logger.info('Disconnecting from database...');
    await prisma.$disconnect();

    logger.info('Worker shutdown complete');
    process.exit(0);
  } catch (error) {
    logger.error('Error during shutdown', error);
    process.exit(1);
  }
}

async function initializeWorker(): Promise<void> {
  try {
    logger.info('Initializing worker service...');

    await prisma.$connect();
    logger.info('Database connected');

    healthChecker.register(
      'worker',
      async () => {
        try {
          await prisma.$queryRaw`SELECT 1`;
          return true;
        } catch (error) {
          return false;
        }
      },
      { critical: true }
    );

    // Create Workers
    const emailWorker = new Worker(EMAIL_QUEUE_NAME, processors.email, {
      connection: connection as any,
      concurrency: WORKER_CONCURRENCY,
    });

    const imageWorker = new Worker(IMAGE_QUEUE_NAME, processors.image, {
      connection: connection as any,
      concurrency: WORKER_CONCURRENCY,
    });

    const workflowWorker = new Worker(WORKFLOW_QUEUE_NAME, processors.workflow, {
      connection: connection as any,
      concurrency: WORKER_CONCURRENCY,
    });

    const exportWorker = new Worker(EXPORT_QUEUE_NAME, processors.dataExport, {
      connection: connection as any,
      concurrency: WORKER_CONCURRENCY,
    });

    workers.push(emailWorker, imageWorker, workflowWorker, exportWorker);

    // Monitor worker events
    workers.forEach(worker => {
      worker.on('completed', (job) => {
        logger.info(`Job ${job.id} completed in queue ${worker.name}`);
      });

      worker.on('failed', (job, err) => {
        logger.error(`Job ${job?.id} failed in queue ${worker.name}: ${err.message}`);
      });

      worker.on('error', (err) => {
        logger.error(`Worker error in queue ${worker.name}: ${err.message}`);
      });
    });

    logger.info('Worker service initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize worker', error);
    throw new AppError('Worker initialization failed', 500);
  }
}

async function startWorker(): Promise<void> {
  try {
    await initializeWorker();
    logger.info(`Worker service started with concurrency: ${WORKER_CONCURRENCY}`);

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    process.on('uncaughtException', (error) => {
      logger.error('Uncaught exception', error);
      gracefulShutdown('uncaughtException');
    });

    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled rejection', new Error(String(reason)), { promise });
      gracefulShutdown('unhandledRejection');
    });

  } catch (error) {
    logger.error('Failed to start worker', error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

if (require.main === module) {
  startWorker().catch((error) => {
    logger.error('Worker startup error', error);
    process.exit(1);
  });
}

export { startWorker, initializeWorker, gracefulShutdown };
