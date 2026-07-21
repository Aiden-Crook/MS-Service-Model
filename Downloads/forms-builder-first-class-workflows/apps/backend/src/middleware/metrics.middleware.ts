import { Request, Response, NextFunction } from 'express';
import { metricsRegistry, createCounter, createHistogram, createGauge } from '../lib/metrics';

const httpRequestsTotal = createCounter('http_requests_total');
const httpRequestDuration = createHistogram('http_request_duration_ms', {
  buckets: [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000],
});
const activeConnections = createGauge('http_active_connections');

let activeConnectionsCount = 0;
const responseTimes: number[] = [];
let errorCount = 0;

export function metricsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();
  
  activeConnectionsCount++;
  activeConnections.set(activeConnectionsCount);

  res.on('finish', () => {
    const duration = Date.now() - start;
    const route = req.route?.path || req.path;
    const method = req.method.toLowerCase();
    const statusCode = res.statusCode.toString();

    httpRequestsTotal.inc(1, {
      method,
      route,
      status: statusCode,
    });

    httpRequestDuration.observe(duration, {
      method,
      route,
      status: statusCode,
    });

    responseTimes.push(duration);
    if (responseTimes.length > 1000) {
      responseTimes.shift();
    }

    if (statusCode.startsWith('4') || statusCode.startsWith('5')) {
      errorCount++;
    }

    activeConnectionsCount--;
    activeConnections.set(activeConnectionsCount);
  });

  next();
}

export function getMetrics() {
  return {
    requestCount: httpRequestsTotal.get()?.value || 0,
    averageResponseTime: responseTimes.length > 0 
      ? responseTimes.reduce((sum, time) => sum + time, 0) / responseTimes.length 
      : 0,
    slowRequests: responseTimes.filter(time => time > 1000).length,
    errorCount,
    responseTimes: [...responseTimes]
  };
}

export function clearMetrics() {
  responseTimes.length = 0;
  errorCount = 0;
}

export function getMetricsMiddleware(_req: Request, res: Response): void {
  res.set('Content-Type', 'text/plain');
  res.send(metricsRegistry.exportPrometheus());
}
