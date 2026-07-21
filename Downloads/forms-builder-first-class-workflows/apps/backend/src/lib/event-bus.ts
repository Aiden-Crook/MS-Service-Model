import { logger } from '../utils/logger';

export interface EventListener<T = any> {
  (data: T, metadata?: Record<string, any>): void | Promise<void>;
}

export interface EventSubscription {
  event: string;
  listener: EventListener;
  once: boolean;
}

export interface EventBusOptions {
  maxListeners?: number;
  enableMetrics?: boolean;
}

export interface EventMetrics {
  event: string;
  emitCount: number;
  listenerCount: number;
  lastEmittedAt?: Date;
  avgProcessingTime?: number;
}

export class EventBus {
  private listeners: Map<string, Set<EventListener>> = new Map();
  private subscriptions: Set<EventSubscription> = new Set();
  private options: Required<EventBusOptions>;
  private metrics: Map<string, EventMetrics> = new Map();

  constructor(options: EventBusOptions = {}) {
    this.options = {
      maxListeners: options.maxListeners || 100,
      enableMetrics: options.enableMetrics ?? false,
    };
  }

  on<T = any>(event: string, listener: EventListener<T>): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }

    const eventListeners = this.listeners.get(event)!;

    if (eventListeners.size >= this.options.maxListeners) {
      logger.warn('Max listeners reached for event', { event, maxListeners: this.options.maxListeners });
    }

    eventListeners.add(listener);
    this.subscriptions.add({ event, listener, once: false });

    if (this.options.enableMetrics) {
      this.updateMetrics(event);
    }

    return () => this.off(event, listener);
  }

  once<T = any>(event: string, listener: EventListener<T>): () => void {
    const onceListener: EventListener<T> = async (data) => {
      await listener(data);
      this.off(event, onceListener);
    };

    this.subscriptions.add({ event, listener: onceListener, once: true });
    return this.on(event, onceListener);
  }

  off(event: string, listener?: EventListener): void {
    if (!listener) {
      this.listeners.delete(event);
      this.metrics.delete(event);
      return;
    }

    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.delete(listener);
      if (eventListeners.size === 0) {
        this.listeners.delete(event);
      }
    }

    this.subscriptions.forEach((sub) => {
      if (sub.event === event && sub.listener === listener) {
        this.subscriptions.delete(sub);
      }
    });
  }

  async emit<T = any>(event: string, data?: T, metadata?: Record<string, any>): Promise<void> {
    const startTime = Date.now();

    const eventListeners = this.listeners.get(event);
    if (!eventListeners || eventListeners.size === 0) {
      logger.debug('No listeners for event', { event });
      return;
    }

    const promises = Array.from(eventListeners).map(async (listener) => {
      try {
        await listener(data as T, metadata);
      } catch (error) {
        logger.error('Error in event listener', error as Error, { event });
      }
    });

    await Promise.all(promises);

    logger.debug('Emitting event', { event, listenerCount: eventListeners.size });

    if (this.options.enableMetrics) {
      const processingTime = Date.now() - startTime;
      this.updateMetrics(event, processingTime);
    }
  }

  async emitAsync<T = any>(event: string, data?: T, metadata?: Record<string, any>): Promise<any[]> {
    const eventListeners = this.listeners.get(event);
    if (!eventListeners || eventListeners.size === 0) {
      return [];
    }

    const promises = Array.from(eventListeners).map(async (listener) => {
      try {
        const result = await listener(data as T, metadata);
        return { success: true, result };
      } catch (error) {
        logger.error('Event listener error', error as Error, { event });
        return { success: false, error };
      }
    });

    return Promise.all(promises);
  }

  removeAllListeners(event?: string): void {
    if (event) {
      this.listeners.delete(event);
      this.metrics.delete(event);
    } else {
      this.listeners.clear();
      this.metrics.clear();
    }

    if (!event) {
      this.subscriptions.clear();
    } else {
      this.subscriptions.forEach((sub) => {
        if (sub.event === event) {
          this.subscriptions.delete(sub);
        }
      });
    }
  }

  listenerCount(event: string): number {
    return this.listeners.get(event)?.size || 0;
  }

  eventNames(): string[] {
    return Array.from(this.listeners.keys());
  }

  getMetrics(event?: string): EventMetrics | EventMetrics[] {
    if (event) {
      return this.metrics.get(event) || this.createMetrics(event);
    }

    return Array.from(this.metrics.values());
  }

  getStats(): {
    totalEvents: number;
    totalListeners: number;
    totalSubscriptions: number;
    topEvents: Array<{ event: string; listenerCount: number }>;
  } {
    const eventNames = this.eventNames();
    const totalListeners = eventNames.reduce((sum, event) => sum + this.listenerCount(event), 0);

    const topEvents = eventNames
      .map((event) => ({ event, listenerCount: this.listenerCount(event) }))
      .sort((a, b) => b.listenerCount - a.listenerCount)
      .slice(0, 10);

    return {
      totalEvents: eventNames.length,
      totalListeners,
      totalSubscriptions: this.subscriptions.size,
      topEvents,
    };
  }

  private updateMetrics(event: string, processingTime?: number): void {
    let metrics = this.metrics.get(event);

    if (!metrics) {
      metrics = this.createMetrics(event);
      this.metrics.set(event, metrics);
    }

    metrics.emitCount++;
    metrics.listenerCount = this.listenerCount(event);
    metrics.lastEmittedAt = new Date();

    if (processingTime !== undefined) {
      if (metrics.avgProcessingTime === undefined) {
        metrics.avgProcessingTime = processingTime;
      } else {
        metrics.avgProcessingTime = (metrics.avgProcessingTime * 0.9) + (processingTime * 0.1);
      }
    }
  }

  private createMetrics(event: string): EventMetrics {
    return {
      event,
      emitCount: 0,
      listenerCount: this.listenerCount(event),
    };
  }
}

export const eventBus = new EventBus({
  maxListeners: parseInt(process.env.EVENT_BUS_MAX_LISTENERS || '100'),
  enableMetrics: process.env.EVENT_BUS_ENABLE_METRICS === 'true',
});

export default EventBus;
