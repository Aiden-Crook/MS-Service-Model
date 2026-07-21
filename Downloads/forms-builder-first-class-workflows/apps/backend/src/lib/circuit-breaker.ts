import { logger } from '../utils/logger';

export interface CircuitBreakerOptions {
  failureThreshold?: number;
  successThreshold?: number;
  timeout?: number;
  resetTimeout?: number;
  halfOpenMaxCalls?: number;
  onStateChange?: (state: CircuitState) => void;
}

export type CircuitState = 'closed' | 'open' | 'half-open';

export interface CircuitStats {
  state: CircuitState;
  failureCount: number;
  successCount: number;
  lastFailureTime?: Date;
  lastSuccessTime?: Date;
  totalCalls: number;
  totalFailures: number;
  totalSuccesses: number;
}

export class CircuitBreaker {
  private static instances: Map<string, CircuitBreaker> = new Map();

  private state: CircuitState = 'closed';
  private failureCount: number = 0;
  private successCount: number = 0;
  private lastFailureTime?: Date;
  private lastSuccessTime?: Date;
  private totalCalls: number = 0;
  private totalFailures: number = 0;
  private totalSuccesses: number = 0;
  private halfOpenCalls: number = 0;
  private options: Required<CircuitBreakerOptions>;

  constructor(
    private name: string,
    options: CircuitBreakerOptions = {}
  ) {
    this.options = {
      failureThreshold: options.failureThreshold || 5,
      successThreshold: options.successThreshold || 3,
      timeout: options.timeout || 10000,
      resetTimeout: options.resetTimeout || 30000,
      halfOpenMaxCalls: options.halfOpenMaxCalls || 5,
      onStateChange: options.onStateChange || (() => {}),
    };
  }

  static create(name: string, options?: CircuitBreakerOptions): CircuitBreaker {
    if (this.instances.has(name)) {
      return this.instances.get(name)!;
    }

    const breaker = new CircuitBreaker(name, options);
    this.instances.set(name, breaker);
    return breaker;
  }

  static get(name: string): CircuitBreaker | undefined {
    return this.instances.get(name);
  }

  static getAll(): CircuitBreaker[] {
    return Array.from(this.instances.values());
  }

  static reset(name: string): boolean {
    const breaker = this.instances.get(name);
    if (breaker) {
      breaker.reset();
      return true;
    }
    return false;
  }

  static resetAll(): void {
    this.instances.forEach((breaker) => breaker.reset());
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    this.totalCalls++;

    if (this.state === 'open') {
      if (this.shouldAttemptReset()) {
        this.transitionTo('half-open');
      } else {
        throw new Error(`Circuit breaker '${this.name}' is OPEN`);
      }
    }

    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Circuit breaker timeout')), this.options.timeout);
      });

      const result = await Promise.race([fn(), timeoutPromise]);

      this.onSuccess();

      return result;
    } catch (error) {
      this.onFailure(error as Error);
      throw error;
    }
  }

  async executeWithFallback<T>(
    fn: () => Promise<T>,
    fallback: (error: Error) => T | Promise<T>
  ): Promise<T> {
    try {
      return await this.execute(fn);
    } catch (error) {
      return fallback(error as Error);
    }
  }

  getState(): CircuitState {
    return this.state;
  }

  getStats(): CircuitStats {
    return {
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      lastFailureTime: this.lastFailureTime,
      lastSuccessTime: this.lastSuccessTime,
      totalCalls: this.totalCalls,
      totalFailures: this.totalFailures,
      totalSuccesses: this.totalSuccesses,
    };
  }

  reset(): void {
    this.state = 'closed';
    this.failureCount = 0;
    this.successCount = 0;
    this.halfOpenCalls = 0;
    this.lastFailureTime = undefined;
    this.lastSuccessTime = undefined;

    logger.info('Circuit breaker reset', { name: this.name });
  }

  private onSuccess(): void {
    this.successCount++;
    this.totalSuccesses++;
    this.lastSuccessTime = new Date();

    if (this.state === 'half-open') {
      this.halfOpenCalls++;

      if (this.successCount >= this.options.successThreshold) {
        this.transitionTo('closed');
      } else if (this.halfOpenCalls >= this.options.halfOpenMaxCalls) {
        this.transitionTo('open');
      }
    } else if (this.state === 'closed') {
      this.failureCount = 0;
    }
  }

  private onFailure(error: Error): void {
    this.failureCount++;
    this.totalFailures++;
    this.lastFailureTime = new Date();

    logger.warn('Circuit breaker failure', {
      name: this.name,
      state: this.state,
      error: error.message,
      failureCount: this.failureCount,
    });

    if (this.state === 'closed' && this.failureCount >= this.options.failureThreshold) {
      this.transitionTo('open');
    } else if (this.state === 'half-open') {
      this.transitionTo('open');
    }
  }

  private shouldAttemptReset(): boolean {
    if (!this.lastFailureTime) return false;

    const timeSinceLastFailure = Date.now() - this.lastFailureTime.getTime();
    return timeSinceLastFailure >= this.options.resetTimeout;
  }

  private transitionTo(newState: CircuitState): void {
    const oldState = this.state;
    this.state = newState;

    if (newState === 'closed') {
      this.failureCount = 0;
      this.successCount = 0;
      this.halfOpenCalls = 0;
    } else if (newState === 'half-open') {
      this.successCount = 0;
      this.halfOpenCalls = 0;
    }

    logger.info('Circuit breaker state changed', {
      name: this.name,
      oldState,
      newState,
    });

    this.options.onStateChange(newState);
  }
}

export function createCircuitBreaker(name: string, options?: CircuitBreakerOptions): CircuitBreaker {
  return CircuitBreaker.create(name, options);
}

export function withCircuitBreaker<T>(
  fn: () => Promise<T>,
  name: string,
  options?: CircuitBreakerOptions
): () => Promise<T> {
  const breaker = createCircuitBreaker(name, options);

  return () => breaker.execute(fn);
}

export class CircuitBreakerRegistry {
  private static instance: CircuitBreakerRegistry;

  private constructor() {}

  static getInstance(): CircuitBreakerRegistry {
    if (!this.instance) {
      this.instance = new CircuitBreakerRegistry();
    }
    return this.instance;
  }

  create(name: string, options?: CircuitBreakerOptions): CircuitBreaker {
    return CircuitBreaker.create(name, options);
  }

  get(name: string): CircuitBreaker | undefined {
    return CircuitBreaker.get(name);
  }

  getAll(): CircuitBreaker[] {
    return CircuitBreaker.getAll();
  }

  getStats(): Map<string, CircuitStats> {
    const stats = new Map<string, CircuitStats>();

    CircuitBreaker.getAll().forEach((breaker) => {
      stats.set(breaker['name'], breaker.getStats());
    });

    return stats;
  }

  reset(name: string): boolean {
    return CircuitBreaker.reset(name);
  }

  resetAll(): void {
    CircuitBreaker.resetAll();
  }

  getHealth(): {
    total: number;
    closed: number;
    open: number;
    halfOpen: number;
  } {
    const breakers = CircuitBreaker.getAll();

    return {
      total: breakers.length,
      closed: breakers.filter((b) => b.getState() === 'closed').length,
      open: breakers.filter((b) => b.getState() === 'open').length,
      halfOpen: breakers.filter((b) => b.getState() === 'half-open').length,
    };
  }
}

export const circuitBreakerRegistry = CircuitBreakerRegistry.getInstance();

export default CircuitBreaker;
