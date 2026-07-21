export interface HealthCheckResult {
  status: 'healthy' | 'unhealthy' | 'degraded';
  name: string;
  message?: string;
  data?: Record<string, any>;
  timestamp: Date;
  duration: number;
}

export interface HealthCheck {
  name: string;
  check: () => Promise<HealthCheckResult | boolean>;
  critical?: boolean;
  timeout?: number;
}

export interface HealthReport {
  status: 'healthy' | 'unhealthy' | 'degraded';
  timestamp: Date;
  checks: HealthCheckResult[];
  summary: {
    total: number;
    healthy: number;
    unhealthy: number;
    degraded: number;
    critical: {
      total: number;
      healthy: number;
      unhealthy: number;
    };
  };
}

export interface HealthCheckOptions {
  timeout?: number;
  critical?: boolean;
}

export class HealthChecker {
  private checks: Map<string, HealthCheck> = new Map();
  private history: Map<string, HealthCheckResult[]> = new Map();
  private readonly maxHistoryLength: number = 10;

  register(name: string, check: HealthCheck['check'], options: HealthCheckOptions = {}): void {
    this.checks.set(name, {
      name,
      check,
      critical: options.critical ?? false,
      timeout: options.timeout ?? 5000,
    });

    if (!this.history.has(name)) {
      this.history.set(name, []);
    }
  }

  unregister(name: string): void {
    this.checks.delete(name);
    this.history.delete(name);
  }

  async check(name: string): Promise<HealthCheckResult> {
    const healthCheck = this.checks.get(name);

    if (!healthCheck) {
      throw new Error(`Health check '${name}' not found`);
    }

    const startTime = Date.now();

    try {
      const result = await this.withTimeout(healthCheck.check(), healthCheck.timeout!);

      const healthCheckResult: HealthCheckResult = {
        name,
        status: this.determineStatus(result),
        message: typeof result === 'boolean' ? undefined : result.message,
        data: typeof result === 'boolean' ? undefined : result.data,
        timestamp: new Date(),
        duration: Date.now() - startTime,
      };

      this.addToHistory(name, healthCheckResult);

      return healthCheckResult;
    } catch (error) {
      const healthCheckResult: HealthCheckResult = {
        name,
        status: 'unhealthy',
        message: (error as Error).message || 'Health check failed',
        timestamp: new Date(),
        duration: Date.now() - startTime,
      };

      this.addToHistory(name, healthCheckResult);

      return healthCheckResult;
    }
  }

  async checkAll(): Promise<HealthReport> {
    const checkPromises = Array.from(this.checks.keys()).map((name) =>
      this.check(name).catch((error) => ({
        name,
        status: 'unhealthy' as const,
        message: error.message,
        timestamp: new Date(),
        duration: 0,
      }))
    );

    const results = await Promise.all(checkPromises);

    return this.generateReport(results);
  }

  async checkCritical(): Promise<HealthReport> {
    const criticalChecks = Array.from(this.checks.entries())
      .filter(([, check]) => check.critical)
      .map(([name]) => name);

    if (criticalChecks.length === 0) {
      return this.generateReport([]);
    }

    const checkPromises = criticalChecks.map((name) =>
      this.check(name).catch((error) => ({
        name,
        status: 'unhealthy' as const,
        message: error.message,
        timestamp: new Date(),
        duration: 0,
      }))
    );

    const results = await Promise.all(checkPromises);

    return this.generateReport(results);
  }

  getCheckNames(): string[] {
    return Array.from(this.checks.keys());
  }

  getHistory(name: string): HealthCheckResult[] {
    return this.history.get(name) || [];
  }

  getLastResult(name: string): HealthCheckResult | null {
    const history = this.history.get(name);
    return history && history.length > 0 ? history[0] : null;
  }

  clearHistory(name?: string): void {
    if (name) {
      this.history.set(name, []);
    } else {
      this.history.forEach((_, key) => this.history.set(key, []));
    }
  }

  private async withTimeout<T>(promise: Promise<T>, timeout: number): Promise<T> {
    return Promise.race([
      promise,
      new Promise<T>((_, reject) =>
        setTimeout(() => reject(new Error(`Health check timed out after ${timeout}ms`)), timeout)
      ),
    ]);
  }

  private determineStatus(result: any): 'healthy' | 'unhealthy' | 'degraded' {
    if (typeof result === 'boolean') {
      return result ? 'healthy' : 'unhealthy';
    }

    if (result && typeof result.status === 'string') {
        return result.status;
    }

    return 'unhealthy';
  }

  private generateReport(results: HealthCheckResult[]): HealthReport {
    const healthy = results.filter((r) => r.status === 'healthy').length;
    const unhealthy = results.filter((r) => r.status === 'unhealthy').length;
    const degraded = results.filter((r) => r.status === 'degraded').length;

    const criticalChecks = Array.from(this.checks.values()).filter((c) => c.critical);
    const criticalHealthy = results.filter((r) => r.status === 'healthy' && criticalChecks.some((c) => c.name === r.name)).length;
    const criticalUnhealthy = results.filter((r) => r.status === 'unhealthy' && criticalChecks.some((c) => c.name === r.name)).length;

    let overallStatus: 'healthy' | 'unhealthy' | 'degraded';

    if (criticalUnhealthy > 0) {
      overallStatus = 'unhealthy';
    } else if (unhealthy > 0 || degraded > 0) {
      overallStatus = 'degraded';
    } else {
      overallStatus = 'healthy';
    }

    return {
      status: overallStatus,
      timestamp: new Date(),
      checks: results,
      summary: {
        total: results.length,
        healthy,
        unhealthy,
        degraded,
        critical: {
          total: criticalChecks.length,
          healthy: criticalHealthy,
          unhealthy: criticalUnhealthy,
        },
      },
    };
  }

  private addToHistory(name: string, result: HealthCheckResult): void {
    const history = this.history.get(name) || [];
    history.unshift(result);

    if (history.length > this.maxHistoryLength) {
      history.pop();
    }

    this.history.set(name, history);
  }
}

export const healthChecker = new HealthChecker();

export default HealthChecker;
