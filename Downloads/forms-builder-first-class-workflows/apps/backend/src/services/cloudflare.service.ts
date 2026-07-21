import axios from 'axios';
import { logger } from '../utils/logger';
import { circuitBreakerRegistry } from '../lib/circuit-breaker';

export class CloudflareService {
  private static apiToken = process.env.CLOUDFLARE_API_TOKEN;
  private static zoneId = process.env.CLOUDFLARE_ZONE_ID;
  private static baseUrl = 'https://api.cloudflare.com/client/v4';

  private static dnsBreaker = circuitBreakerRegistry.create('cloudflare-dns', {
    failureThreshold: 5,
    successThreshold: 3,
    timeout: 10000,
    resetTimeout: 30000,
  });

  private static hostnameBreaker = circuitBreakerRegistry.create('cloudflare-hostname', {
    failureThreshold: 3,
    successThreshold: 2,
    timeout: 15000,
    resetTimeout: 60000,
  });

  static async createCnameRecord(name: string, content: string = 'quokkaforms.com') {
    if (!this.apiToken || !this.zoneId) {
      logger.warn('Cloudflare credentials not configured, skipping DNS record creation');
      return null;
    }

    return this.dnsBreaker.executeWithFallback(
      async () => {
        const existing = await this.getDnsRecord(name);
        if (existing) {
          logger.info(`DNS record for ${name} already exists`);
          return existing;
        }

        logger.info(`Creating CNAME record for ${name} pointing to ${content}`);
        const response = await axios.post(
          `${this.baseUrl}/zones/${this.zoneId}/dns_records`,
          {
            type: 'CNAME',
            name: name,
            content: content,
            ttl: 1,
            proxied: true,
          },
          {
            headers: {
              'Authorization': `Bearer ${this.apiToken}`,
              'Content-Type': 'application/json',
            },
          }
        );

        return response.data.result;
      },
      (error) => {
        logger.error('Failed to create Cloudflare DNS record:', { error: error.message });
        return null;
      }
    );
  }

  static async getDnsRecord(name: string) {
    if (!this.apiToken || !this.zoneId) return null;

    return this.dnsBreaker.executeWithFallback(
      async () => {
        const response = await axios.get(
          `${this.baseUrl}/zones/${this.zoneId}/dns_records`,
          {
            params: {
              name: name,
              type: 'CNAME'
            },
            headers: {
              'Authorization': `Bearer ${this.apiToken}`,
              'Content-Type': 'application/json',
            },
          }
        );

        const records = response.data.result;
        return records.length > 0 ? records[0] : null;
      },
      (error) => {
        logger.error('Failed to get Cloudflare DNS record:', { error: error.message });
        return null;
      }
    );
  }

  static async createCustomHostname(hostname: string) {
    if (!this.apiToken || !this.zoneId) {
      logger.warn('Cloudflare credentials not configured, skipping Custom Hostname creation');
      return null;
    }

    return this.hostnameBreaker.executeWithFallback(
      async () => {
        logger.info(`Creating Cloudflare Custom Hostname for ${hostname}`);
        const response = await axios.post(
          `${this.baseUrl}/zones/${this.zoneId}/custom_hostnames`,
          {
            hostname: hostname,
            ssl: {
              method: 'http',
              type: 'dv'
            }
          },
          {
            headers: {
              'Authorization': `Bearer ${this.apiToken}`,
              'Content-Type': 'application/json',
            },
          }
        );
        return response.data.result;
      },
      (error) => {
        logger.error('Failed to create Cloudflare Custom Hostname:', { error: error.message });
        return null;
      }
    );
  }
}
