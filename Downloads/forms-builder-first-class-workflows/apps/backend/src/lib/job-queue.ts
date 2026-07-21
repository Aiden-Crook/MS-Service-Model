import { logger } from '../utils/logger';

export interface JobData {
  [key: string]: any;
}

export interface JobOptions {
  delay?: number;
  attempts?: number;
  backoff?: {
    type: 'exponential' | 'fixed';
    delay: number;
  };
  timeout?: number;
  priority?: number;
  removeOnComplete?: boolean;
  removeOnFail?: boolean;
}

export interface Job<T extends JobData = JobData> {
  id: string;
  name: string;
  data: T;
  options: Required<JobOptions>;
  attempts: number;
  failedAttempts: number;
  processedOn?: Date;
  failedOn?: Date;
  completedOn?: Date;
  stacktrace?: string[];
  delayedOn?: Date;
  result?: any;
  error?: Error;
}

export interface JobResult {
  success: boolean;
  result?: any;
  error?: Error;
}

export interface JobProcessor<T extends JobData = JobData> {
  (job: Job<T>): Promise<any>;
}

export interface QueueStats {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
}

export class JobQueue {
  private queues: Map<string, Job[]> = new Map();
  private processors: Map<string, JobProcessor> = new Map();
  private activeJobs: Map<string, Set<string>> = new Map();
  private stats: Map<string, QueueStats> = new Map();
  private processing: boolean = true;
  private concurrency: number = 5;

  constructor(options: { concurrency?: number } = {}) {
    this.concurrency = options.concurrency || 5;
  }

  async add<T extends JobData = JobData>(
    queueName: string,
    jobName: string,
    data: T,
    options: JobOptions = {}
  ): Promise<Job<T>> {
    const defaultOptions: Required<JobOptions> = {
      delay: 0,
      attempts: 3,
      backoff: { type: 'exponential', delay: 1000 },
      timeout: 30000,
      priority: 0,
      removeOnComplete: true,
      removeOnFail: false,
    };

    const mergedOptions = { ...defaultOptions, ...options };

    const job: Job<T> = {
      id: this.generateJobId(),
      name: jobName,
      data,
      options: mergedOptions,
      attempts: 0,
      failedAttempts: 0,
    };

    if (!this.queues.has(queueName)) {
      this.queues.set(queueName, []);
      this.activeJobs.set(queueName, new Set());
      this.stats.set(queueName, {
        waiting: 0,
        active: 0,
        completed: 0,
        failed: 0,
        delayed: 0,
      });
    }

    const queue = this.queues.get(queueName)!;
    const stats = this.stats.get(queueName)!;

    if (mergedOptions.delay > 0) {
      job.delayedOn = new Date(Date.now() + mergedOptions.delay);
      queue.push(job);
      stats.delayed++;
    } else {
      queue.push(job);
      stats.waiting++;
    }

    logger.info('Job added to queue', { queueName, jobName, jobId: job.id });

    this.startProcessing(queueName);

    return job;
  }

  async addBulk<T extends JobData = JobData>(
    queueName: string,
    jobs: Array<{ name: string; data: T; options?: JobOptions }>
  ): Promise<Job<T>[]> {
    return Promise.all(
      jobs.map((job) => this.add(queueName, job.name, job.data, job.options))
    );
  }

  registerProcessor<T extends JobData = JobData>(
    queueName: string,
    processor: JobProcessor<T>
  ): void {
    if (!this.queues.has(queueName)) {
      this.queues.set(queueName, []);
      this.activeJobs.set(queueName, new Set());
      this.stats.set(queueName, {
        waiting: 0,
        active: 0,
        completed: 0,
        failed: 0,
        delayed: 0,
      });
    }
    this.processors.set(queueName, processor as JobProcessor);
    logger.info('Processor registered', { queueName });
  }

  async process(queueName: string, concurrency?: number): Promise<void> {
    if (concurrency) {
      this.concurrency = concurrency;
    }

    await this.startProcessing(queueName);
  }

  async pause(queueName: string): Promise<void> {
    logger.info('Queue paused', { queueName });
    this.processing = false;
  }

  async resume(queueName: string): Promise<void> {
    logger.info('Queue resumed', { queueName });
    this.processing = true;
    await this.startProcessing(queueName);
  }

  async getJob(queueName: string, jobId: string): Promise<Job | undefined> {
    const queue = this.queues.get(queueName);
    if (!queue) return undefined;

    return queue.find((job) => job.id === jobId);
  }

  async getJobs(queueName: string, state?: 'waiting' | 'active' | 'completed' | 'failed' | 'delayed'): Promise<Job[]> {
    const queue = this.queues.get(queueName);
    if (!queue) return [];

    if (!state) return queue;

    return queue.filter((job) => {
      switch (state) {
        case 'waiting':
          return !job.processedOn && !job.failedOn && !job.completedOn && !job.delayedOn;
        case 'active':
          return job.processedOn && !job.completedOn && !job.failedOn;
        case 'completed':
          return !!job.completedOn;
        case 'failed':
          return !!job.failedOn;
        case 'delayed':
          return !!job.delayedOn;
        default:
          return false;
      }
    });
  }

  async getStats(queueName: string): Promise<QueueStats | undefined> {
    return this.stats.get(queueName);
  }

  async remove(queueName: string, jobId: string): Promise<boolean> {
    const queue = this.queues.get(queueName);
    if (!queue) return false;

    const index = queue.findIndex((job) => job.id === jobId);
    if (index === -1) return false;

    queue.splice(index, 1);
    logger.info('Job removed', { queueName, jobId });

    return true;
  }

  async retry(queueName: string, jobId: string): Promise<boolean> {
    const queue = this.queues.get(queueName);
    if (!queue) return false;

    const job = queue.find((j) => j.id === jobId);
    if (!job) return false;

    job.attempts = 0;
    job.failedAttempts = 0;
    job.failedOn = undefined;
    job.stacktrace = undefined;

    const stats = this.stats.get(queueName)!;
    stats.failed--;
    stats.waiting++;

    logger.info('Job retried', { queueName, jobId });

    this.startProcessing(queueName);

    return true;
  }

  async clear(queueName: string, state?: 'waiting' | 'active' | 'completed' | 'failed' | 'delayed'): Promise<number> {
    const queue = this.queues.get(queueName);
    if (!queue) return 0;

    if (!state) {
      const count = queue.length;
      queue.length = 0;
      this.stats.set(queueName, {
        waiting: 0,
        active: 0,
        completed: 0,
        failed: 0,
        delayed: 0,
      });
      return count;
    }

    const filteredJobs = queue.filter((job) => {
      let shouldKeep = true;

      switch (state) {
        case 'waiting':
          shouldKeep = !!(job.processedOn || job.failedOn || job.completedOn || job.delayedOn);
          break;
        case 'active':
          shouldKeep = !job.processedOn || !!job.completedOn || !!job.failedOn;
          break;
        case 'completed':
          shouldKeep = !job.completedOn;
          break;
        case 'failed':
          shouldKeep = !job.failedOn;
          break;
        case 'delayed':
          shouldKeep = !job.delayedOn;
          break;
      }

      return shouldKeep;
    });

    const removedCount = queue.length - filteredJobs.length;
    queue.length = 0;
    queue.push(...filteredJobs);

    this.recalculateStats(queueName);

    logger.info('Jobs cleared', { queueName, state, count: removedCount });

    return removedCount;
  }

  private async startProcessing(queueName: string): Promise<void> {
    if (!this.processing) return;

    const queue = this.queues.get(queueName);
    if (!queue) return;

    const processor = this.processors.get(queueName);
    if (!processor) {
      logger.warn('No processor registered', { queueName });
      return;
    }

    const activeJobs = this.activeJobs.get(queueName)!;

    while (activeJobs.size < this.concurrency && this.processing) {
      const job = this.getNextJob(queueName);
      if (!job) break;

      activeJobs.add(job.id);

      this.processJob(queueName, job, processor)
        .then(() => {
          activeJobs.delete(job.id);
        })
        .catch(() => {
          activeJobs.delete(job.id);
        });
    }
  }

  private getNextJob(queueName: string): Job | undefined {
    const queue = this.queues.get(queueName);
    if (!queue) return undefined;

    const now = Date.now();

    for (let i = 0; i < queue.length; i++) {
      const job = queue[i];

      if (!job.processedOn && !job.completedOn && !job.failedOn) {
        if (job.delayedOn && job.delayedOn.getTime() > now) {
          continue;
        }

        queue.splice(i, 1);
        return job;
      }
    }

    return undefined;
  }

  private async processJob(queueName: string, job: Job, processor: JobProcessor): Promise<void> {
    const stats = this.stats.get(queueName)!;
    const queue = this.queues.get(queueName)!;

    job.processedOn = new Date();
    stats.waiting--;
    stats.active++;

    logger.info('Job processing started', { queueName, jobId: job.id, jobName: job.name });

    try {
      let timeoutId: NodeJS.Timeout;
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error('Job timeout')), job.options.timeout);
      });

      // Attach a catch to processor to prevent unhandled rejections if it finishes after timeout
      const processorPromise = processor(job);
      processorPromise.catch(err => {
        logger.error(`Job processor error (late): ${err.message}`, { jobId: job.id, queueName });
      });

      const result = await Promise.race([processorPromise, timeoutPromise]);
      clearTimeout(timeoutId!);

      job.completedOn = new Date();
      job.result = result;
      stats.active--;
      stats.completed++;

      logger.info('Job completed', { queueName, jobId: job.id, attempts: job.attempts });

      if (job.options.removeOnComplete) {
        const index = queue.indexOf(job);
        if (index !== -1) {
          queue.splice(index, 1);
        }
      }
    } catch (error) {
      job.attempts++;
      job.failedAttempts++;
      job.stacktrace = (job.stacktrace || []).concat((error as Error).stack || '');
      stats.active--;

      if (job.attempts >= job.options.attempts) {
        job.failedOn = new Date();
        job.error = error as Error;
        stats.failed++;

        logger.error('Job failed permanently', error, {
          queueName,
          jobId: job.id,
          attempts: job.attempts,
        });

        if (job.options.removeOnFail) {
          const index = queue.indexOf(job);
          if (index !== -1) {
            queue.splice(index, 1);
          }
        }
      } else {
        let delay = job.options.backoff.delay;

        if (job.options.backoff.type === 'exponential') {
          delay = delay * Math.pow(2, job.failedAttempts);
        }

        job.delayedOn = new Date(Date.now() + delay);
        queue.push(job);
        stats.delayed++;

        logger.warn('Job failed, retrying', {
          queueName,
          jobId: job.id,
          attempts: job.attempts,
          delay,
        });
      }
    }
  }

  private recalculateStats(queueName: string): void {
    const queue = this.queues.get(queueName);
    if (!queue) return;

    const stats: QueueStats = {
      waiting: 0,
      active: 0,
      completed: 0,
      failed: 0,
      delayed: 0,
    };

    queue.forEach((job) => {
      if (job.completedOn) {
        stats.completed++;
      } else if (job.failedOn) {
        stats.failed++;
      } else if (job.processedOn) {
        stats.active++;
      } else if (job.delayedOn) {
        stats.delayed++;
      } else {
        stats.waiting++;
      }
    });

    this.stats.set(queueName, stats);
  }

  private generateJobId(): string {
    return `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export const jobQueue = new JobQueue({
  concurrency: parseInt(process.env.JOB_QUEUE_CONCURRENCY || '5'),
});

export default JobQueue;
