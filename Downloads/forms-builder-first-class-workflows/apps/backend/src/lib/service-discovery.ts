import { logger } from '../utils/logger';

export interface ServiceInstance {
  id: string;
  name: string;
  address: string;
  port: number;
  metadata?: Record<string, any>;
  healthCheckUrl?: string;
  registeredAt: Date;
  lastHeartbeat: Date;
}

export interface ServiceRegistration {
  name: string;
  address: string;
  port: number;
  metadata?: Record<string, any>;
  healthCheckUrl?: string;
  ttl?: number;
}

export interface ServiceQuery {
  name?: string;
  metadata?: Record<string, any>;
  healthyOnly?: boolean;
}

export class ServiceDiscovery {
  private static instance: ServiceDiscovery;

  private services: Map<string, ServiceInstance[]> = new Map();
  private serviceById: Map<string, ServiceInstance> = new Map();
  private heartbeatIntervals: Map<string, NodeJS.Timeout> = new Map();
  private readonly defaultTTL: number = 30000;

  private constructor() {}

  static getInstance(): ServiceDiscovery {
    if (!this.instance) {
      this.instance = new ServiceDiscovery();
    }
    return this.instance;
  }

  register(registration: ServiceRegistration): ServiceInstance {
    const serviceId = this.generateServiceId(registration);
    const existing = this.serviceById.get(serviceId);

    if (existing) {
      this.updateHeartbeat(serviceId);
      return existing;
    }

    const instance: ServiceInstance = {
      id: serviceId,
      name: registration.name,
      address: registration.address,
      port: registration.port,
      metadata: registration.metadata || {},
      healthCheckUrl: registration.healthCheckUrl,
      registeredAt: new Date(),
      lastHeartbeat: new Date(),
    };

    if (!this.services.has(registration.name)) {
      this.services.set(registration.name, []);
    }

    this.services.get(registration.name)!.push(instance);
    this.serviceById.set(serviceId, instance);

    const ttl = registration.ttl || this.defaultTTL;
    this.startHeartbeat(serviceId, ttl);

    logger.info('Service registered', {
      serviceId,
      name: registration.name,
      address: `${registration.address}:${registration.port}`,
    });

    return instance;
  }

  deregister(serviceId: string): boolean {
    const instance = this.serviceById.get(serviceId);

    if (!instance) {
      return false;
    }

    const services = this.services.get(instance.name);

    if (services) {
      const index = services.findIndex((s) => s.id === serviceId);
      if (index !== -1) {
        services.splice(index, 1);
      }
    }

    this.serviceById.delete(serviceId);

    this.stopHeartbeat(serviceId);

    logger.info('Service deregistered', { serviceId, name: instance.name });

    return true;
  }

  heartbeat(serviceId: string): boolean {
    const instance = this.serviceById.get(serviceId);

    if (!instance) {
      return false;
    }

    instance.lastHeartbeat = new Date();

    return true;
  }

  updateHeartbeat(serviceId: string): boolean {
    const instance = this.serviceById.get(serviceId);

    if (!instance) {
      return false;
    }

    instance.lastHeartbeat = new Date();

    return true;
  }

  async discover(query: ServiceQuery): Promise<ServiceInstance[]> {
    let results: ServiceInstance[] = [];

    if (query.name) {
      results = this.services.get(query.name) || [];
    } else {
      results = Array.from(this.serviceById.values());
    }

    if (query.metadata) {
      results = results.filter((instance) => {
        return Object.entries(query.metadata!).every(([key, value]) => {
          return instance.metadata?.[key] === value;
        });
      });
    }

    if (query.healthyOnly) {
      results = await this.filterHealthyServices(results);
    }

    return results;
  }

  async getService(query: ServiceQuery): Promise<ServiceInstance | undefined> {
    const instances = await this.discover(query);

    if (instances.length === 0) {
      return undefined;
    }

    return instances[Math.floor(Math.random() * instances.length)];
  }

  async getHealthyService(query: ServiceQuery): Promise<ServiceInstance | undefined> {
    const instances = await this.discover({ ...query, healthyOnly: true });

    if (instances.length === 0) {
      return undefined;
    }

    return instances[Math.floor(Math.random() * instances.length)];
  }

  getServiceInstance(serviceId: string): ServiceInstance | undefined {
    return this.serviceById.get(serviceId);
  }

  getAllServices(): ServiceInstance[] {
    return Array.from(this.serviceById.values());
  }

  getServiceNames(): string[] {
    return Array.from(this.services.keys());
  }

  async healthCheck(serviceId: string): Promise<boolean> {
    const instance = this.serviceById.get(serviceId);

    if (!instance) {
      return false;
    }

    if (!instance.healthCheckUrl) {
      return true;
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(instance.healthCheckUrl, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
      });

      clearTimeout(timeout);

      return response.ok;
    } catch (error) {
      logger.warn('Service health check failed', { serviceId, error });
      return false;
    }
  }

  async checkAllServices(): Promise<void> {
    const now = Date.now();
    const servicesToRemove: string[] = [];

    for (const [serviceId, instance] of this.serviceById.entries()) {
      const timeSinceHeartbeat = now - instance.lastHeartbeat.getTime();
      const ttl = this.getTTL(serviceId) || this.defaultTTL;

      if (timeSinceHeartbeat > ttl * 2) {
        servicesToRemove.push(serviceId);
      } else if (instance.healthCheckUrl) {
        const isHealthy = await this.healthCheck(serviceId);

        if (!isHealthy && timeSinceHeartbeat > ttl) {
          servicesToRemove.push(serviceId);
        }
      }
    }

    for (const serviceId of servicesToRemove) {
      this.deregister(serviceId);
    }
  }

  private async filterHealthyServices(instances: ServiceInstance[]): Promise<ServiceInstance[]> {
    const healthChecks = instances.map(async (instance) => {
      const isHealthy = await this.healthCheck(instance.id);
      return isHealthy ? instance : null;
    });

    const results = await Promise.all(healthChecks);

    return results.filter((instance): instance is ServiceInstance => instance !== null);
  }

  private generateServiceId(registration: ServiceRegistration): string {
    const seed = `${registration.name}:${registration.address}:${registration.port}`;
    return Buffer.from(seed).toString('base64');
  }

  private startHeartbeat(serviceId: string, ttl: number): void {
    const interval = setInterval(() => {
      const instance = this.serviceById.get(serviceId);
      if (!instance) {
        this.stopHeartbeat(serviceId);
        return;
      }

      const timeSinceHeartbeat = Date.now() - instance.lastHeartbeat.getTime();

      if (timeSinceHeartbeat > ttl * 2) {
        this.deregister(serviceId);
      }
    }, ttl / 2);

    this.heartbeatIntervals.set(serviceId, interval);
  }

  private stopHeartbeat(serviceId: string): void {
    const interval = this.heartbeatIntervals.get(serviceId);

    if (interval) {
      clearInterval(interval);
      this.heartbeatIntervals.delete(serviceId);
    }
  }

  private getTTL(serviceId: string): number | undefined {
    return this.heartbeatIntervals.has(serviceId) ? this.defaultTTL : undefined;
  }

  getStats(): {
    totalServices: number;
    totalInstances: number;
    byService: Record<string, number>;
  } {
    const byService: Record<string, number> = {};

    this.services.forEach((instances, name) => {
      byService[name] = instances.length;
    });

    return {
      totalServices: this.services.size,
      totalInstances: this.serviceById.size,
      byService,
    };
  }
}

export const serviceDiscovery = ServiceDiscovery.getInstance();

export default ServiceDiscovery;
