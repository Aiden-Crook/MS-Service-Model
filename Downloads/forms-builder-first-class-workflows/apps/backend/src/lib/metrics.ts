export interface Metric {
  name: string;
  type: 'counter' | 'gauge' | 'histogram' | 'summary';
  value: number;
  labels?: Record<string, string>;
  timestamp: Date;
}

export interface HistogramOptions {
  buckets?: number[];
  labels?: Record<string, string>;
}

export interface SummaryOptions {
  percentiles?: number[];
  maxAge?: number;
  ageBuckets?: number;
  labels?: Record<string, string>;
}

export class MetricsRegistry {
  private metrics: Map<string, any> = new Map();
  private history: Map<string, Metric[]> = new Map();
  private readonly maxHistoryLength: number = 100;

  counter(name: string, labels?: Record<string, string>): void {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, { type: 'counter', value: 0, labels });
    }

    const metric = this.metrics.get(name);
    metric.value++;
    metric.labels = { ...metric.labels, ...labels };

    this.recordMetric(name, metric.value, labels);
  }

  increment(name: string, value: number = 1, labels?: Record<string, string>): void {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, { type: 'counter', value: 0, labels });
    }

    const metric = this.metrics.get(name);
    metric.value += value;
    metric.labels = { ...metric.labels, ...labels };

    this.recordMetric(name, metric.value, labels);
  }

  gauge(name: string, value: number, labels?: Record<string, string>): void {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, { type: 'gauge', value: 0, labels });
    }

    const metric = this.metrics.get(name);
    metric.value = value;
    metric.labels = { ...metric.labels, ...labels };

    this.recordMetric(name, value, labels);
  }

  incrementGauge(name: string, value: number = 1, labels?: Record<string, string>): void {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, { type: 'gauge', value: 0, labels });
    }

    const metric = this.metrics.get(name);
    metric.value += value;
    metric.labels = { ...metric.labels, ...labels };

    this.recordMetric(name, metric.value, labels);
  }

  decrementGauge(name: string, value: number = 1, labels?: Record<string, string>): void {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, { type: 'gauge', value: 0, labels });
    }

    const metric = this.metrics.get(name);
    metric.value -= value;
    metric.labels = { ...metric.labels, ...labels };

    this.recordMetric(name, metric.value, labels);
  }

  histogram(name: string, value: number, options?: HistogramOptions): void {
    if (!this.metrics.has(name)) {
      const defaultBuckets = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];
      this.metrics.set(name, {
        type: 'histogram',
        sum: 0,
        count: 0,
        buckets: options?.buckets || defaultBuckets,
        bucketCounts: new Array((options?.buckets || defaultBuckets).length + 1).fill(0),
        labels: {},
      });
    }

    const metric = this.metrics.get(name);
    metric.sum += value;
    metric.count++;

    for (let i = 0; i < metric.buckets.length; i++) {
      if (value <= metric.buckets[i]) {
        metric.bucketCounts[i]++;
      }
    }
    metric.bucketCounts[metric.buckets.length]++;

    this.recordMetric(name, value, options?.labels);
  }

  summary(name: string, value: number, options?: SummaryOptions): void {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, {
        type: 'summary',
        values: [],
        count: 0,
        sum: 0,
        percentiles: options?.percentiles || [0.5, 0.9, 0.95, 0.99],
      });
    }

    const metric = this.metrics.get(name);
    metric.values.push(value);
    metric.count++;
    metric.sum += value;

    if (metric.values.length > 1000) {
      metric.values.shift();
    }

    this.recordMetric(name, value, options?.labels);
  }

  getMetric(name: string): any {
    return this.metrics.get(name);
  }

  getAllMetrics(): Record<string, any> {
    const result: Record<string, any> = {};

    this.metrics.forEach((metric, name) => {
      result[name] = { ...metric };

      if (metric.type === 'histogram' || metric.type === 'summary') {
        delete result[name].values;
      }
    });

    return result;
  }

  getHistory(name: string): Metric[] {
    return this.history.get(name) || [];
  }

  reset(name?: string): void {
    if (name) {
      this.metrics.delete(name);
      this.history.delete(name);
    } else {
      this.metrics.clear();
      this.history.clear();
    }
  }

  timing(name: string, fn: () => Promise<any>): Promise<any> {
    const start = Date.now();

    return fn().finally(() => {
      const duration = Date.now() - start;
      this.histogram(name, duration);
    });
  }

  private recordMetric(name: string, value: number, labels?: Record<string, string>): void {
    const metric = this.metrics.get(name);

    if (!this.history.has(name)) {
      this.history.set(name, []);
    }

    const history = this.history.get(name)!;

    history.push({
      name,
      type: metric.type,
      value,
      labels,
      timestamp: new Date(),
    });

    if (history.length > this.maxHistoryLength) {
      history.shift();
    }
  }

  export(): string {
    const metrics = this.getAllMetrics();
    return JSON.stringify(metrics, null, 2);
  }

  exportPrometheus(): string {
    let output = '';

    this.metrics.forEach((metric, name) => {
      const labels = metric.labels ? this.formatLabels(metric.labels) : '';

      switch (metric.type) {
        case 'counter':
        case 'gauge':
          output += `# TYPE ${name} ${metric.type}\n`;
          output += `${name}${labels} ${metric.value}\n`;
          break;

        case 'histogram':
          output += `# TYPE ${name} histogram\n`;
          output += `${name}_sum${labels} ${metric.sum}\n`;
          output += `${name}_count${labels} ${metric.count}\n`;

          metric.buckets.forEach((bucket: number, index: number) => {
            const cumulativeCount = metric.bucketCounts.slice(0, index + 1).reduce((a: number, b: number) => a + b, 0);
            output += `${name}_bucket{le="${bucket}"} ${cumulativeCount}\n`;
          });
          output += `${name}_bucket{le="+Inf"} ${metric.count}\n`;
          break;

        case 'summary':
          output += `# TYPE ${name} summary\n`;
          output += `${name}_sum${labels} ${metric.sum}\n`;
          output += `${name}_count${labels} ${metric.count}\n`;

          const sortedValues = [...metric.values].sort((a, b) => a - b);
          metric.percentiles.forEach((percentile: number) => {
            const index = Math.floor(percentile * sortedValues.length);
            output += `${name}{quantile="${percentile}"} ${sortedValues[index] || 0}\n`;
          });
          break;
      }

      output += '\n';
    });

    return output;
  }

  private formatLabels(labels: Record<string, string>): string {
    const pairs = Object.entries(labels).map(([key, value]) => `${key}="${value}"`);
    return pairs.length > 0 ? `{${pairs.join(',')}}` : '';
  }
}

export const metricsRegistry = new MetricsRegistry();

export function createTimer(name: string) {
  const start = Date.now();

  return () => {
    const duration = Date.now() - start;
    metricsRegistry.histogram(name, duration);
    return duration;
  };
}

export function measureAsync<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const start = Date.now();

  return fn().finally(() => {
    const duration = Date.now() - start;
    metricsRegistry.histogram(name, duration);
  });
}

export function createCounter(name: string, description?: string) {
  return {
    inc: (value: number = 1, labels?: Record<string, string>) => {
      metricsRegistry.increment(name, value, labels);
    },
    get: () => metricsRegistry.getMetric(name),
  };
}

export function createGauge(name: string, description?: string) {
  return {
    set: (value: number, labels?: Record<string, string>) => {
      metricsRegistry.gauge(name, value, labels);
    },
    inc: (value: number = 1, labels?: Record<string, string>) => {
      metricsRegistry.incrementGauge(name, value, labels);
    },
    dec: (value: number = 1, labels?: Record<string, string>) => {
      metricsRegistry.decrementGauge(name, value, labels);
    },
    get: () => metricsRegistry.getMetric(name),
  };
}

export function createHistogram(name: string, options?: HistogramOptions) {
  return {
    observe: (value: number, labels?: Record<string, string>) => {
      metricsRegistry.histogram(name, value, { ...options, labels });
    },
    timer: () => {
      const start = Date.now();
      return () => {
        const duration = Date.now() - start;
        metricsRegistry.histogram(name, duration, options?.labels);
        return duration;
      };
    },
    get: () => metricsRegistry.getMetric(name),
  };
}

export function createSummary(name: string, options?: SummaryOptions) {
  return {
    observe: (value: number, labels?: Record<string, string>) => {
      metricsRegistry.summary(name, value, { ...options, labels });
    },
    timer: () => {
      const start = Date.now();
      return () => {
        const duration = Date.now() - start;
        metricsRegistry.summary(name, duration, options?.labels);
        return duration;
      };
    },
    get: () => metricsRegistry.getMetric(name),
  };
}

export default MetricsRegistry;
