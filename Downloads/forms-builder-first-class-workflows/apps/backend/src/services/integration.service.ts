import { integrationRepository } from '../repositories/integration.repository';
import { IntegrationEntity, CreateIntegrationRequest, UpdateIntegrationRequest } from '../types/integration.types';
import { logger } from '../utils/logger';
import { AppError } from '../utils/AppError';
import axios from 'axios';
import * as ftp from 'basic-ftp';
import nodemailer from 'nodemailer';
import { getStorageService, IStorageService } from './storage.service';
import { DocumentService } from './document.service';
import path from 'path';
import { circuitBreakerRegistry } from '../lib/circuit-breaker';
import { normalizeRows } from './data-connectors/row-normalizer';
import { XMLParser } from 'fast-xml-parser';
import { unwrapGraphQLType, mapGraphQLScalarToFieldType } from './data-connectors/graphql-schema-mapper';
import { SQL_ADAPTERS, toSqlConnectionConfig } from './data-connectors/sql/dispatch';
import { SqlDialect } from './data-connectors/sql/types';

// The Data Source dialog stores custom headers as an array of {key, value} rows (stable
// row identity while editing); axios wants a plain header object.
export function buildCustomHeaders(config: any): Record<string, string> {
  if (!Array.isArray(config?.headers)) return {};
  const headers: Record<string, string> = {};
  for (const h of config.headers) {
    if (h?.key) headers[h.key] = h.value;
  }
  return headers;
}

export class IntegrationService {
  private storageService: IStorageService;
  private documentService: DocumentService;

  private static salesforceBreaker = circuitBreakerRegistry.create('salesforce-api', {
    failureThreshold: 5,
    successThreshold: 3,
    timeout: 15000,
    resetTimeout: 30000,
  });

  private static googleBreaker = circuitBreakerRegistry.create('google-api', {
    failureThreshold: 5,
    successThreshold: 3,
    timeout: 10000,
    resetTimeout: 30000,
  });

  private static microsoftBreaker = circuitBreakerRegistry.create('microsoft-api', {
    failureThreshold: 5,
    successThreshold: 3,
    timeout: 10000,
    resetTimeout: 30000,
  });

  private static genericApiBreaker = circuitBreakerRegistry.create('generic-api', {
    failureThreshold: 3,
    successThreshold: 2,
    timeout: 30000,
    resetTimeout: 60000,
  });

  constructor() {
    this.storageService = getStorageService();
    this.documentService = new DocumentService();
  }

  async saveFile(
    buffer: Buffer, 
    originalName: string, 
    mimeType: string = 'application/octet-stream', 
    userId?: string, 
    tenantId?: string,
    options?: { submissionId?: string; type?: 'System' | 'Submission' }
  ): Promise<string> {
    const document = await this.documentService.saveDocument(buffer, originalName, mimeType, userId, tenantId, undefined, options);
    return document.url;
  }

  async createIntegration(userId: string, request: CreateIntegrationRequest): Promise<IntegrationEntity> {
    try {
      const integration = await integrationRepository.create(userId, request);
      logger.info(`Integration created: ${integration.id} by user: ${userId}`);
      return integration;
    } catch (error) {
      logger.error('Failed to create integration:', error);
      throw new Error('Failed to create integration');
    }
  }

  async getUserIntegrations(userId: string): Promise<IntegrationEntity[]> {
    try {
      return await integrationRepository.findAll(userId);
    } catch (error) {
      logger.error(`Failed to get integrations for user ${userId}:`, error);
      return [];
    }
  }

  async getTenantIntegrations(tenantId: string): Promise<IntegrationEntity[]> {
    try {
      return await integrationRepository.findByTenant(tenantId);
    } catch (error) {
      logger.error(`Failed to get integrations for tenant ${tenantId}:`, error);
      return [];
    }
  }

  async getIntegration(id: string, userId: string): Promise<IntegrationEntity | null> {
    try {
      const integration = await integrationRepository.findById(id);
      if (!integration || integration.userId !== userId) {
        return null;
      }
      return integration;
    } catch (error) {
      logger.error(`Failed to get integration ${id}:`, error);
      return null;
    }
  }

  async updateIntegration(id: string, userId: string, request: UpdateIntegrationRequest): Promise<IntegrationEntity | null> {
    try {
      // Verify ownership
      const existing = await integrationRepository.findById(id);
      if (!existing || existing.userId !== userId) {
        return null;
      }

      const updated = await integrationRepository.update(id, request);
      logger.info(`Integration updated: ${id} by user: ${userId}`);
      return updated;
    } catch (error) {
      logger.error(`Failed to update integration ${id}:`, error);
      return null;
    }
  }

  async deleteIntegration(id: string, userId: string): Promise<boolean> {
    try {
      // Verify ownership
      const existing = await integrationRepository.findById(id);
      if (!existing || existing.userId !== userId) {
        return false;
      }

      const deleted = await integrationRepository.delete(id);
      if (deleted) {
        logger.info(`Integration deleted: ${id} by user: ${userId}`);
      }
      return deleted;
    } catch (error) {
      logger.error(`Failed to delete integration ${id}:`, error);
      return false;
    }
  }

  public async getSalesforceAccessToken(config: any): Promise<string> {
    return IntegrationService.salesforceBreaker.execute(async () => {
      const isSandbox = config.environment === 'sandbox';
      const authHost = isSandbox ? 'https://test.salesforce.com' : 'https://login.salesforce.com';
      const tokenUrl = `${authHost}/services/oauth2/token`;

      const params = new URLSearchParams();

      if (config.refresh_token) {
        params.append('grant_type', 'refresh_token');
        params.append('client_id', config.clientId);
        params.append('client_secret', config.clientSecret);
        params.append('refresh_token', config.refresh_token);
      } else {
        throw new Error('No refresh token found. Please authenticate with Salesforce first.');
      }

      const response = await axios.post(tokenUrl, params, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });

      return response.data.access_token;
    });
  }

  getSalesforceAuthUrl(env: 'production' | 'sandbox', clientId: string, redirectUri: string, state: string): string {
    const host = env === 'sandbox' ? 'https://test.salesforce.com' : 'https://login.salesforce.com';
    // Note: We rely on the Connected App's configured scopes. 
    // Ensure "Perform requests on your behalf at any time (refresh_token, offline_access)" is enabled in Salesforce.
    return `${host}/services/oauth2/authorize?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}&prompt=login%20consent`;
  }

  async exchangeSalesforceCode(code: string, env: 'production' | 'sandbox', clientId: string, clientSecret: string, redirectUri: string): Promise<any> {
    return IntegrationService.salesforceBreaker.execute(async () => {
      const host = env === 'sandbox' ? 'https://test.salesforce.com' : 'https://login.salesforce.com';
      const tokenUrl = `${host}/services/oauth2/token`;

      const params = new URLSearchParams();
      params.append('grant_type', 'authorization_code');
      params.append('code', code);
      params.append('client_id', clientId);
      params.append('client_secret', clientSecret);
      params.append('redirect_uri', redirectUri);

      const response = await axios.post(tokenUrl, params, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });

      logger.info(`Salesforce auth exchange response keys: ${Object.keys(response.data).join(', ')}`);

      return response.data;
    });
  }

  // --- Google OAuth ---

  getGoogleAuthUrl(clientId: string, redirectUri: string, state: string): string {
    const scopes = [
      'https://www.googleapis.com/auth/gmail.send',
      'https://www.googleapis.com/auth/userinfo.email'
    ].join(' ');
    
    // Use provided clientId or fallback to system env
    const finalClientId = clientId || process.env.GOOGLE_CLIENT_ID;
    if (!finalClientId) throw new Error('Google Client ID is not configured. Please provide a Client ID or configure the system environment variables.');

    return `https://accounts.google.com/o/oauth2/v2/auth?response_type=code&client_id=${finalClientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scopes)}&state=${state}&access_type=offline&prompt=consent`;
  }

  async exchangeGoogleCode(code: string, clientId: string, clientSecret: string, redirectUri: string): Promise<any> {
    return IntegrationService.googleBreaker.execute(async () => {
      const finalClientId = clientId || process.env.GOOGLE_CLIENT_ID;
      const finalClientSecret = clientSecret || process.env.GOOGLE_CLIENT_SECRET;

      if (!finalClientId || !finalClientSecret) throw new Error('Google Client ID/Secret not configured');

      const tokenUrl = 'https://oauth2.googleapis.com/token';

      const params = new URLSearchParams();
      params.append('code', code);
      params.append('client_id', finalClientId);
      params.append('client_secret', finalClientSecret);
      params.append('redirect_uri', redirectUri);
      params.append('grant_type', 'authorization_code');

      const response = await axios.post(tokenUrl, params, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });

      return response.data;
    });
  }

  // --- Microsoft OAuth ---

  getMicrosoftAuthUrl(clientId: string, redirectUri: string, state: string, tenantId: string = 'common'): string {
    const scopes = [
      'https://graph.microsoft.com/Mail.Send',
      'https://graph.microsoft.com/User.Read',
      'offline_access'
    ].join(' ');

    const finalClientId = clientId || process.env.MICROSOFT_CLIENT_ID;
    if (!finalClientId) throw new Error('Microsoft Client ID is not configured. Please provide a Client ID or configure the system environment variables.');

    return `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/authorize?client_id=${finalClientId}&response_type=code&redirect_uri=${encodeURIComponent(redirectUri)}&response_mode=query&scope=${encodeURIComponent(scopes)}&state=${state}`;
  }

  async exchangeMicrosoftCode(code: string, clientId: string, clientSecret: string, redirectUri: string, tenantId: string = 'common'): Promise<any> {
    return IntegrationService.microsoftBreaker.execute(async () => {
      const finalClientId = clientId || process.env.MICROSOFT_CLIENT_ID;
      const finalClientSecret = clientSecret || process.env.MICROSOFT_CLIENT_SECRET;

      if (!finalClientId || !finalClientSecret) throw new Error('Microsoft Client ID/Secret not configured');

      const tokenUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;

      const params = new URLSearchParams();
      params.append('client_id', finalClientId);
      params.append('scope', 'https://graph.microsoft.com/Mail.Send https://graph.microsoft.com/User.Read offline_access');
      params.append('code', code);
      params.append('redirect_uri', redirectUri);
      params.append('grant_type', 'authorization_code');
      params.append('client_secret', finalClientSecret);

      const response = await axios.post(tokenUrl, params, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });

      return response.data;
    });
  }

  async getIntegrationObjects(integrationId: string, userId: string): Promise<any[]> {
    const integration = await this.getIntegration(integrationId, userId);
    if (!integration) throw new Error('Integration not found');

    const config = typeof integration.config === 'string' ? JSON.parse(integration.config) : integration.config;

    if (integration.type === 'salesforce') {
      const accessToken = await this.getSalesforceAccessToken(config);
      const instanceUrl = config.instanceUrl || 'https://login.salesforce.com';
      // Clean instance URL if it ends with /
      const cleanUrl = instanceUrl.endsWith('/') ? instanceUrl.slice(0, -1) : instanceUrl;
      
      const response = await axios.get(`${cleanUrl}/services/data/v57.0/sobjects`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });

      return response.data.sobjects
        .filter((obj: any) => obj.createable && obj.updateable && !obj.deprecatedAndHidden)
        .map((obj: any) => ({
          name: obj.name,
          label: obj.label
        }))
        .sort((a: any, b: any) => a.label.localeCompare(b.label));
    }
    
    return [];
  }

  async getIntegrationObjectFields(integrationId: string, objectName: string, userId: string): Promise<any[]> {
    const integration = await this.getIntegration(integrationId, userId);
    if (!integration) throw new Error('Integration not found');

    const config = typeof integration.config === 'string' ? JSON.parse(integration.config) : integration.config;

    if (integration.type === 'salesforce') {
      const accessToken = await this.getSalesforceAccessToken(config);
      const instanceUrl = config.instanceUrl || 'https://login.salesforce.com';
      const cleanUrl = instanceUrl.endsWith('/') ? instanceUrl.slice(0, -1) : instanceUrl;
      
      const response = await axios.get(`${cleanUrl}/services/data/v57.0/sobjects/${objectName}/describe`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });

      return response.data.fields.map((field: any) => ({
        name: field.name,
        label: field.label,
        type: field.type,
        required: !field.nillable && !field.defaultedOnCreate
      })).sort((a: any, b: any) => a.label.localeCompare(b.label));
    }
    
    return [];
  }

  // Auth header construction shared by fetchData, discoverSchema, and testConnection
  // for the Form Data Source "api" config shape (baseUrl/authType/authKey/authValue/authToken).
  private buildApiAuthHeaders(config: any): Record<string, string> {
    if (config.authType === 'basic') {
      const auth = Buffer.from(`${config.authKey}:${config.authValue}`).toString('base64');
      return { Authorization: `Basic ${auth}` };
    } else if (config.authType === 'bearer') {
      return { Authorization: `Bearer ${config.authToken}` };
    } else if (config.authType === 'apiKey') {
      // API Key can be in header or query param; defaults to header.
      return { [config.authKey]: config.authValue };
    }
    return {};
  }

  // Resolves file content for file-type sources (csv/json/xml), handling both a public URL
  // fetch and an uploaded file (read from the document store, falling back to local disk) —
  // mirrors the upload-detection the csv `fetchData` branch has always used.
  private async resolveFileContent(config: any, kind: string): Promise<string> {
    const isUpload = config.sourceType === 'upload' || (config.url && config.url.startsWith('/uploads/'));

    if (!isUpload) {
      if (!config.url) throw new AppError(`${kind} file URL is required`, 400);
      try {
        const response = await axios.get(config.url, { responseType: 'text' });
        return typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
      } catch (error: any) {
        throw new AppError(`Failed to fetch ${kind} file: ${error.message}`, 502);
      }
    }

    if (!config.url) throw new AppError(`${kind} file path is missing`, 400);

    try {
      const document = await this.documentService.getDocumentByUrl(config.url);
      if (document && document.content) {
        return document.content.toString('utf-8');
      }
    } catch (dbError) {
      logger.warn(`Failed to load document from DB for URL ${config.url}, falling back to filesystem`, { error: dbError });
    }

    const filename = path.basename(config.url);
    const filePath = path.join(process.cwd(), 'uploads', filename);
    try {
      const fs = require('fs').promises;
      await fs.access(filePath);
      return await fs.readFile(filePath, 'utf-8');
    } catch (err: any) {
      if (err.code === 'ENOENT') {
        throw new AppError(`File not found at ${filePath}. Please upload the file again.`, 404);
      }
      throw new AppError(`Failed to read ${kind} file: ${err.message}`, 500);
    }
  }

  async fetchData(integrationId: string | null, userId?: string, params?: { query?: string }, overrideConfig?: any): Promise<any[]> {
    try {
      let integration = null;
      let config = overrideConfig || {};
      let type = config.type;

      if (integrationId) {
        if (userId) {
          integration = await this.getIntegration(integrationId, userId);
        } else {
          // Public access or system access - skip ownership check
          integration = await integrationRepository.findById(integrationId);
        }
        
        // If integration ID is provided but not found, throw error
        if (!integration) throw new Error('Integration not found');
        
        try {
          const storedConfig = typeof integration.config === 'string' ? JSON.parse(integration.config) : integration.config;
          // Merge configs: stored config takes precedence for base settings, but overrideConfig can add runtime params
          config = { ...storedConfig, ...config };
          type = integration.type;
        } catch (e) {
          logger.error(`Failed to parse integration config for ${integrationId}`, e);
          throw new Error('Invalid integration configuration');
        }
      }

      if (!type) {
        logger.error('DataSource configuration missing type', { config, integrationId });
        throw new Error('DataSource configuration missing type');
      }
      
      logger.info(`Fetching data for type: ${type}`, { integrationId, config });

      // Use the resolved config
      if (type === 'file' && config.subType === 'json') {
        const content = await this.resolveFileContent(config, 'JSON');
        return normalizeRows(JSON.parse(content));
      }

      if (type === 'file' && config.subType === 'xml') {
        const content = await this.resolveFileContent(config, 'XML');
        const parser = new XMLParser();
        return normalizeRows(parser.parse(content));
      }

       if (type === 'csv' || (type === 'file' && config.subType === 'csv')) {
         let content = '';
         
         // Auto-detect upload if URL starts with /uploads/ and sourceType is not set or set to url (if user edited it manually but kept the path)
         const isUpload = config.sourceType === 'upload' || (config.url && config.url.startsWith('/uploads/'));

         if (isUpload) {
            // Try to fetch from DB first (persistence fix)
            if (config.url) {
                try {
                    const document = await this.documentService.getDocumentByUrl(config.url);
                    if (document && document.content) {
                        logger.info(`Loaded CSV content from database for URL: ${config.url}`);
                        content = document.content.toString('utf-8');
                    }
                } catch (dbError) {
                    logger.warn(`Failed to load document from DB for URL ${config.url}, falling back to filesystem`, { error: dbError });
                }
            }

            // If not found in DB, try filesystem (legacy/fallback)
            if (!content) {
                // Handle file upload path
                if (!config.url) throw new Error('CSV file path is missing');
                
                // Construct local file path
                // LocalStorageService saves to process.cwd() + /uploads/ + filename
                const filename = path.basename(config.url);
                const uploadsDir = path.join(process.cwd(), 'uploads');
                const filePath = path.join(uploadsDir, filename);
                
                logger.info(`Reading CSV file from: ${filePath} (CWD: ${process.cwd()})`);
                
                try {
                    const fs = require('fs').promises;
                    // Check if file exists
                    await fs.access(filePath);
                    content = await fs.readFile(filePath, 'utf-8');
                } catch (err: any) {
                    logger.error(`Failed to read CSV file at ${filePath}`, err);
                    if (err.code === 'ENOENT') {
                        // Try to list the directory to see what's there (for debugging in logs)
                        try {
                            const fs = require('fs').promises;
                            const files = await fs.readdir(uploadsDir);
                            logger.info(`Files in ${uploadsDir}: ${files.join(', ')}`);
                        } catch (e) {
                            logger.error('Failed to list uploads directory', e);
                        }
                        throw new AppError(`File not found at ${filePath}. Please upload the file again.`, 404);
                    }
                    throw new AppError(`Failed to read CSV file: ${err.message}`, 500);
                }
            }
         } else {
           // Handle URL
           if (!config.url) throw new AppError('CSV URL is missing', 400);
           try {
             content = await IntegrationService.genericApiBreaker.execute(async () => {
               const response = await axios.get(config.url);
               return response.data;
             });
           } catch (err: any) {
             logger.error(`Failed to fetch CSV from URL: ${config.url}`, { error: err.message });
             throw new AppError(`Failed to fetch CSV: ${err.message}`, 502);
           }
        }
        
        if (!content) return [];
        
        // Parse CSV
        const delimiter = config.delimiter || ',';
        const hasHeader = config.hasHeader !== false; // Default true
        
        const lines = content.split(/\r?\n/).filter((line: string) => line.trim() !== '');
        if (lines.length === 0) return [];
        
        // Simple regex split that handles quotes
        const parseLine = (line: string) => {
            // Split by delimiter, but ignore delimiters inside double quotes
            // This regex matches the delimiter if it's followed by an even number of quotes
            const regex = new RegExp(`\\s*\\${delimiter}\\s*(?=(?:[^"]*"[^"]*")*[^"]*$)`);
            return line.split(regex).map(val => {
                val = val.trim();
                if (val.startsWith('"') && val.endsWith('"')) {
                    return val.slice(1, -1).replace(/""/g, '"');
                }
                return val;
            });
        };

        const headers = hasHeader ? parseLine(lines[0]) : [];
        const startRow = hasHeader ? 1 : 0;
        
        const result = [];
        for (let i = startRow; i < lines.length; i++) {
           const values = parseLine(lines[i]);
           if (hasHeader) {
               const obj: any = {};
               headers.forEach((h: string, index: number) => {
                   if (h && index < values.length) {
                      obj[h] = values[index];
                   }
               });
               result.push(obj);
           } else {
               result.push(values);
           }
        }
        
        return result;
      }
      
      if (type === 'api') {
        const baseUrl = config.baseUrl?.replace(/\/$/, '') || '';
        // Allow endpoint to be passed in params or config
        // For api_endpoint mode, config.endpoint might be set.
        // For dynamic execution, params.endpoint might be set.
        let endpoint = params?.query || config.endpoint || ''; // reusing params.query as endpoint if not explicit
        if (endpoint.startsWith('/')) endpoint = endpoint.substring(1);
        
        const url = `${baseUrl}${baseUrl && endpoint ? '/' : ''}${endpoint}`;
        
        if (!url || url === '/' || url === '') throw new AppError('API URL is missing', 400);
        
        const method = config.method || 'GET';
        const headers: any = {
          'Content-Type': 'application/json',
          ...buildCustomHeaders(config),
          ...this.buildApiAuthHeaders(config)
        };

        try {
          logger.info(`Executing API request: ${method} ${url}`);
          const data = await IntegrationService.genericApiBreaker.execute(async () => {
            const response = await axios({
              method,
              url,
              headers,
              data: config.body
            });

            return response.data;
          });

          if (Array.isArray(data)) return data;
          if (typeof data === 'object' && data !== null) return [data];
          return [];
        } catch (error: any) {
          logger.error(`API request failed: ${url}`, { error: error.message });
          throw new AppError(`API request failed: ${error.message}`, 502);
        }
      }

      if (type === 'graphql') {
        if (!config.endpoint) throw new AppError('GraphQL endpoint is required', 400);
        if (!config.query) throw new AppError('GraphQL query is required', 400);

        const headers: any = { 'Content-Type': 'application/json' };
        if (Array.isArray(config.headers)) {
          config.headers.forEach((h: any) => {
            if (h.key && h.value) headers[h.key] = h.value;
          });
        }

        try {
          const response = await axios.post(config.endpoint, { query: config.query, variables: config.variables }, { headers });
          if (response.data.errors && response.data.errors.length > 0) {
            throw new AppError(`GraphQL error: ${response.data.errors[0].message}`, 502);
          }
          const rootFieldName = Object.keys(response.data.data || {})[0];
          return normalizeRows(rootFieldName ? response.data.data[rootFieldName] : response.data.data);
        } catch (error: any) {
          if (error instanceof AppError) throw error;
          logger.error(`GraphQL request failed: ${config.endpoint}`, { error: error.message });
          throw new AppError(`GraphQL request failed: ${error.message}`, 502);
        }
      }

      if (type === 'supabase' || config.subType === 'supabase') {
        const url = config.url || config.host;
        const key = config.serviceRoleSecret || config.anonKey;
        const table = config.table || config.objectName || config.tableName || params?.query;

        if (!url || !key) throw new AppError('Supabase URL and Key are missing', 400);
        if (!table) throw new AppError('Supabase table name is missing', 400);

        try {
          const baseUrl = url.replace(/\/$/, '');
          const response = await axios.get(`${baseUrl}/rest/v1/${table}`, {
            headers: {
              'apikey': key,
              'Authorization': `Bearer ${key}`
            },
            params: {
              select: config.select || '*',
              limit: config.limit || 100
            }
          });

          return Array.isArray(response.data) ? response.data : [response.data];
        } catch (error: any) {
          logger.error(`Supabase fetch failed for ${table}:`, error.message);
          throw new AppError(`Supabase request failed: ${error.message}`, 502);
        }
      }

      // Same as discoverSchema: the Form Data Source dialog stores/sends the SQL dialect as
      // config.subType with the generic top-level type left as 'database', so the concrete
      // dialect must be read from subType when type itself is just 'database' — otherwise this
      // never matches and every postgres/mysql/mssql data source silently returns [] here.
      const sqlDialect = type === 'database' ? config.subType : type;
      if (['postgres', 'mysql', 'mssql'].includes(sqlDialect)) {
        const dialect = sqlDialect as SqlDialect;
        const sqlConfig = toSqlConnectionConfig(config);

        const queryText = config.query || params?.query;
        if (queryText) {
          return SQL_ADAPTERS[dialect].executeTemplateQuery(sqlConfig, queryText, config.variables || {});
        }

        const table = config.table || config.tableName || config.objectName;
        if (table) {
          return SQL_ADAPTERS[dialect].executeTableQuery(sqlConfig, {
            table,
            columns: config.columns,
            filters: config.filters,
            distinct: config.distinct,
            limit: config.limit
          });
        }

        throw new AppError('Either a table or a query must be configured for this data source', 400);
      }
      
      return [];
    } catch (error: any) {
      logger.error('Error in fetchData:', error);
      throw error; // Re-throw to be handled by controller
    }
  }

  async discoverSchema(integrationId: string | null, userId: string, overrideConfig?: any): Promise<any> {
    let config = overrideConfig || {};
    let type = config.type;

    if (integrationId) {
      const integration = await this.getIntegration(integrationId, userId);
      if (!integration) throw new Error('Integration not found');
      
      const storedConfig = typeof integration.config === 'string' ? JSON.parse(integration.config) : integration.config;
      config = { ...storedConfig, ...config };
      type = integration.type;
    }

    if (!type) throw new Error('Configuration missing type');

    if (type === 'file' && config.subType === 'json') {
      let rows: any[] = [];
      try {
        rows = await this.fetchData(integrationId, userId, {}, overrideConfig);
      } catch (e) {
        logger.error('Failed to discover JSON schema', e);
        throw new Error('Failed to read JSON file for schema discovery');
      }

      if (rows.length === 0 || typeof rows[0] !== 'object' || rows[0] === null) {
        return { entities: [] };
      }

      const fields = Object.keys(rows[0]).map(key => ({
        name: key,
        label: key,
        type: Array.isArray(rows[0][key]) ? 'array' : typeof rows[0][key]
      }));

      return {
        entities: [
          {
            name: 'main',
            label: path.basename(config.url || 'JSON File'),
            type: 'table',
            fields
          }
        ]
      };
    }

    if (type === 'file' && config.subType === 'xml') {
      let rows: any[] = [];
      try {
        rows = await this.fetchData(integrationId, userId, {}, overrideConfig);
      } catch (e) {
        logger.error('Failed to discover XML schema', e);
        throw new Error('Failed to read XML file for schema discovery');
      }

      if (rows.length === 0 || typeof rows[0] !== 'object' || rows[0] === null) {
        return { entities: [] };
      }

      const fields = Object.keys(rows[0]).map(key => ({
        name: key,
        label: key,
        type: Array.isArray(rows[0][key]) ? 'array' : typeof rows[0][key]
      }));

      return {
        entities: [
          {
            name: 'main',
            label: path.basename(config.url || 'XML File'),
            type: 'table',
            fields
          }
        ]
      };
    }

    if (type === 'csv' || (type === 'file' && config.subType === 'csv')) {
       // For CSV, the "schema" is basically the headers of the file
       // We can reuse the fetchData logic but limit to first few rows to infer schema
       try {
         const data = await this.fetchData(integrationId, userId, {}, overrideConfig);
         if (data && data.length > 0) {
           const firstRow = data[0];
           const fields = Object.keys(firstRow).map(key => ({
             name: key,
             label: key,
             type: typeof firstRow[key] // primitive type inference
           }));
           
           return {
             entities: [
               {
                 name: 'main', // CSV is a single entity
                 label: path.basename(config.url || 'CSV File'),
                 type: 'table',
                 fields
               }
             ]
           };
         }
       } catch (e) {
         logger.error('Failed to discover CSV schema', e);
         throw new Error('Failed to read CSV file for schema discovery');
       }
       return { entities: [] };
    }
    
    // The Form Data Source dialog stores/sends the SQL dialect as config.subType with the
    // generic top-level type left as 'database' (mirroring the 'file'+subType and
    // 'database'+subType('supabase') shapes handled elsewhere in this function) — so the
    // concrete dialect must be read from subType when type itself is just 'database'.
    const sqlDialect = type === 'database' ? config.subType : type;
    if (['postgres', 'mysql', 'mssql'].includes(sqlDialect)) {
      try {
        return await SQL_ADAPTERS[sqlDialect as SqlDialect].discoverSchema(toSqlConnectionConfig(config));
      } catch (error: any) {
        logger.error(`Failed to discover ${sqlDialect} schema:`, error.message);
        return { entities: [] };
      }
    }

    if (type === 'supabase' || config.subType === 'supabase') {
      const url = config.url || config.host;
      const key = config.serviceRoleSecret || config.anonKey;
      
      if (!url || !key) {
        throw new AppError('Supabase URL and Key are required for schema discovery', 400);
      }

      try {
        // PostgREST returns OpenAPI spec at the root
        const response = await axios.get(`${url.replace(/\/$/, '')}/rest/v1/`, {
          headers: {
            'apikey': key,
            'Authorization': `Bearer ${key}`
          }
        });

        const spec = response.data;
        if (spec && spec.definitions) {
          const entities = Object.keys(spec.definitions).map(name => {
            const definition = spec.definitions[name];
            const fields = Object.keys(definition.properties || {}).map(fieldName => {
              const prop = definition.properties[fieldName];
              return {
                name: fieldName,
                label: fieldName.charAt(0).toUpperCase() + fieldName.slice(1).replace(/_/g, ' '),
                type: prop.type || 'string',
                description: prop.description,
                required: definition.required?.includes(fieldName) || false
              };
            });

            return {
              name,
              label: name.charAt(0).toUpperCase() + name.slice(1).replace(/_/g, ' '),
              type: 'table',
              fields
            };
          });

          return { entities };
        }
        
        // Fallback: try to get tables from paths if definitions are missing
        if (spec && spec.paths) {
          const tableNames = Object.keys(spec.paths)
            .filter(path => path !== '/' && !path.startsWith('/rpc/'))
            .map(path => path.replace(/^\//, ''));
          
          const entities = tableNames.map(name => ({
            name,
            label: name.charAt(0).toUpperCase() + name.slice(1).replace(/_/g, ' '),
            type: 'table',
            fields: [] // We might not have field info here
          }));
          
          return { entities };
        }

        return { entities: [] };
      } catch (error: any) {
        logger.error('Failed to discover Supabase schema:', error.message);
        // If it fails, return empty instead of crashing the whole thing if it's a preview
        return { entities: [] };
      }
    }

    if (type === 'api') {
      const baseUrl = config.baseUrl?.replace(/\/$/, '') || '';
      if (!baseUrl) {
        throw new AppError('Base URL is required for schema discovery', 400);
      }

      try {
        const headers: any = {
          'Content-Type': 'application/json',
          ...buildCustomHeaders(config),
          ...this.buildApiAuthHeaders(config)
        };
        const response = await axios.get(baseUrl, { headers });
        const data = response.data;

        // Infer the row-set to derive fields from: a bare array, the first array-valued
        // property of a wrapped response (e.g. { products: [...] }), or a single object.
        let rows: any[];
        if (Array.isArray(data)) {
          rows = data;
        } else if (data && typeof data === 'object') {
          const arrayProp = Object.values(data).find((v) => Array.isArray(v)) as any[] | undefined;
          rows = arrayProp || [data];
        } else {
          rows = [];
        }

        if (rows.length === 0 || typeof rows[0] !== 'object' || rows[0] === null) {
          return { entities: [] };
        }

        const sample = rows[0];
        const fields = Object.keys(sample).map(key => ({
          name: key,
          label: key,
          type: Array.isArray(sample[key]) ? 'array' : typeof sample[key]
        }));

        const entityName = baseUrl.split('/').filter(Boolean).pop() || 'response';

        return {
          entities: [
            {
              name: entityName,
              label: entityName.charAt(0).toUpperCase() + entityName.slice(1).replace(/_/g, ' '),
              type: 'endpoint',
              fields
            }
          ]
        };
      } catch (error: any) {
        logger.error('Failed to discover API schema:', error.message);
        return { entities: [] };
      }
    }

    if (type === 'graphql') {
      if (!config.endpoint) {
        throw new AppError('GraphQL endpoint is required for schema discovery', 400);
      }

      const headers: any = { 'Content-Type': 'application/json' };
      if (Array.isArray(config.headers)) {
        config.headers.forEach((h: any) => {
          if (h.key && h.value) headers[h.key] = h.value;
        });
      }

      const introspectionQuery = `
        query {
          __schema {
            queryType { name }
            types {
              name
              kind
              fields {
                name
                type {
                  kind
                  name
                  ofType {
                    kind
                    name
                    ofType {
                      kind
                      name
                      ofType {
                        kind
                        name
                      }
                    }
                  }
                }
              }
            }
          }
        }
      `;

      try {
        const response = await axios.post(config.endpoint, { query: introspectionQuery }, { headers });
        const schema = response.data?.data?.__schema;
        if (!schema) return { entities: [] };

        const typesByName = new Map<string | null, any>(schema.types.map((t: any) => [t.name, t]));
        const queryType = typesByName.get(schema.queryType?.name);
        if (!queryType?.fields) return { entities: [] };

        const entities = queryType.fields
          .map((field: any) => {
            const returnType = unwrapGraphQLType(field.type);
            if (!returnType || returnType.kind !== 'OBJECT') return null;

            const objectType = typesByName.get(returnType.name);
            if (!objectType?.fields) return null;

            return {
              name: field.name,
              label: field.name.charAt(0).toUpperCase() + field.name.slice(1).replace(/_/g, ' '),
              type: 'query',
              fields: objectType.fields.map((f: any) => {
                const fieldType = unwrapGraphQLType(f.type);
                return {
                  name: f.name,
                  label: f.name,
                  type: mapGraphQLScalarToFieldType(fieldType?.kind || 'SCALAR', fieldType?.name || null)
                };
              })
            };
          })
          .filter((e: any) => e !== null);

        return { entities };
      } catch (error: any) {
        logger.error('Failed to discover GraphQL schema:', error.message);
        return { entities: [] };
      }
    }

    return { entities: [] };
  }

  async testConnection(type: string, config: any, userId?: string): Promise<{ success: boolean; message?: string }> {
    const normalizedType = type?.toLowerCase();
    logger.info(`Testing connection for type: ${normalizedType}`, { configKeys: Object.keys(config || {}) });
    try {
      // If integrationId is provided, look up the stored configuration
      if (config.integrationId && userId) {
        const storedIntegration = await this.getIntegration(config.integrationId, userId);
        if (storedIntegration) {
          // Use stored config, but allow overrides if necessary (though typically we just use stored)
          // For testing connection of a saved integration, we rely on the stored config.
          const storedConfig = typeof storedIntegration.config === 'string' 
            ? JSON.parse(storedIntegration.config) 
            : storedIntegration.config;
          config = { ...storedConfig, ...config };
          // If we are testing a stored integration, use its type
          type = storedIntegration.type;
        } else {
          return { success: false, message: 'Integration not found or access denied' };
        }
      }

      const activeType = (type || normalizedType)?.toLowerCase();

      if (activeType === 'smtp') {
         const transporter = nodemailer.createTransport({
            host: config.host,
            port: Number(config.port),
            secure: config.secure === true || config.secure === 'true',
            auth: {
                user: config.username,
                pass: config.password
            }
         });
         await transporter.verify();
         return { success: true, message: 'Successfully connected to SMTP Server' };
      } else if (activeType === 'gmail') {
        if (!config.access_token) {
           return { success: false, message: 'Not connected to Google' };
        }
        try {
           await axios.get('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
             headers: { Authorization: `Bearer ${config.access_token}` }
           });
           return { success: true, message: 'Successfully connected to Gmail' };
        } catch (e: any) {
           // Simple check: if 401, token might be expired. 
           // In a real scenario, we would use refresh_token to get a new one.
           if (e.response?.status === 401) {
             throw new Error('Access token expired or invalid. Please reconnect.');
           }
           throw e;
        }
      } else if (activeType === 'microsoft') {
        if (!config.access_token) {
           return { success: false, message: 'Not connected to Microsoft' };
        }
        try {
           await axios.get('https://graph.microsoft.com/v1.0/me', {
             headers: { Authorization: `Bearer ${config.access_token}` }
           });
           return { success: true, message: 'Successfully connected to Microsoft 365' };
        } catch (e: any) {
           if (e.response?.status === 401) {
             throw new Error('Access token expired or invalid. Please reconnect.');
           }
           throw e;
        }
      } else if (activeType === 'salesforce') {
        await this.getSalesforceAccessToken(config);
        return { success: true, message: 'Successfully connected to Salesforce' };
      } else if (activeType === 'dynamics') {
        const tokenUrl = `https://login.microsoftonline.com/${config.tenantId}/oauth2/v2.0/token`;
        
        const params = new URLSearchParams();
        params.append('grant_type', 'client_credentials');
        params.append('client_id', config.clientId);
        params.append('client_secret', config.clientSecret);
        params.append('scope', `${config.resourceUrl}/.default`);

        await axios.post(tokenUrl, params, {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        });

        return { success: true, message: 'Successfully connected to Dynamics 365' };
      } else if (activeType === 'rest_api') {
        const headers: any = {};
        if (config.authType === 'bearer') headers['Authorization'] = `Bearer ${config.token}`;
        if (config.authType === 'basic') headers['Authorization'] = `Basic ${Buffer.from(`${config.username}:${config.password}`).toString('base64')}`;
        if (config.authType === 'apikey') headers[config.keyName] = config.keyValue;

        await axios.get(config.baseUrl, { headers });
        return { success: true, message: 'Connected successfully to REST API' };
      } else if (activeType === 'api') {
        // Form Data Source "api" config shape (baseUrl/authType/authKey/authValue/authToken),
        // distinct from the Integration entity's "rest_api" shape handled above.
        if (!config.baseUrl) {
          return { success: false, message: 'Base URL is required' };
        }
        const headers: any = { ...buildCustomHeaders(config), ...this.buildApiAuthHeaders(config) };
        await axios.get(config.baseUrl, { headers });
        return { success: true, message: 'Connected successfully to API' };
      } else if (activeType === 'ftp_upload' || activeType === 'ftp') {
        const client = new ftp.Client();
        client.ftp.verbose = true;
        try {
          await client.access({
            host: config.host,
            port: config.port ? parseInt(config.port) : 21,
            user: config.username,
            password: config.password,
            secure: config.secure === true || config.secure === 'true'
          });
          client.close();
          return { success: true, message: 'Successfully connected to FTP server' };
        } catch (err: any) {
          client.close();
          return { success: false, message: `FTP Connection failed: ${err.message}` };
        }
      } else if (['postgres', 'mysql', 'mssql'].includes(activeType)) {
        if (!config.host || !config.port || !config.database || !config.username) {
          return { success: false, message: 'Missing required connection details (host, port, database, username)' };
        }
        return SQL_ADAPTERS[activeType as SqlDialect].test(toSqlConnectionConfig(config));
      } else if (activeType === 'google_sheets') {
        if (!config.serviceAccountJson) {
           return { success: false, message: 'Missing Service Account JSON' };
        }
        try {
          const json = JSON.parse(config.serviceAccountJson);
          if (json.type === 'service_account' && json.project_id && json.private_key && json.client_email) {
             return { success: true, message: 'Service Account JSON structure is valid' };
          }
          return { success: false, message: 'Invalid Service Account JSON fields' };
        } catch (e) {
          return { success: false, message: 'Invalid JSON format' };
        }
      } else if (activeType === 'airtable') {
        if (!config.apiKey || !config.baseId) {
          return { success: false, message: 'Missing API Key or Base ID' };
        }
        // Simple test to list records from the base (requires table name, but we might just test auth if possible, or just validate fields for now)
        // Airtable API usually requires a table name to test connection properly.
        // We will try to fetch the base schema if enterprise, or just validate the key format if we can't make a call without table.
        // Actually, we can try to hit the "list records" endpoint if the user provided a table, but they haven't yet.
        // Let's just validate fields for now as "valid configuration"
        return { success: true, message: 'Configuration valid' };
      } else if (activeType === 'graphql') {
        if (!config.endpoint) {
          return { success: false, message: 'Missing GraphQL Endpoint' };
        }
        // Try a simple introspection query
        try {
           const headers: any = { 'Content-Type': 'application/json' };
           if (config.headers) {
             config.headers.forEach((h: any) => {
               if (h.key && h.value) headers[h.key] = h.value;
             });
           }
           
           // Introspection query
           const query = `
             query {
               __schema {
                 queryType {
                   name
                 }
               }
             }
           `;
           
           await axios.post(config.endpoint, { query }, { headers });
           return { success: true, message: 'Successfully connected to GraphQL endpoint' };
        } catch (e: any) {
           // Some endpoints might not allow introspection or require specific auth
           // We'll treat 400+ as error but return the message
           throw e; 
        }
      } else if (activeType === 'stripe') {
        if (!config.secretKey) {
          return { success: false, message: 'Missing Secret Key' };
        }
        try {
          await axios.get('https://api.stripe.com/v1/balance', {
            headers: { 'Authorization': `Bearer ${config.secretKey}` }
          });
          return { success: true, message: 'Successfully connected to Stripe' };
        } catch (e: any) {
          throw e;
        }
      } else if (activeType === 'slack') {
         if (!config.botToken) {
          return { success: false, message: 'Missing Bot Token' };
        }
        try {
          const response = await axios.post('https://slack.com/api/auth.test', {}, {
            headers: { 'Authorization': `Bearer ${config.botToken}` }
          });
          if (response.data.ok) {
            return { success: true, message: `Successfully connected as ${response.data.user}` };
          } else {
            return { success: false, message: `Slack Error: ${response.data.error}` };
          }
        } catch (e: any) {
          throw e;
        }
      } else if (activeType === 'twilio') {
        if (!config.accountSid || !config.authToken) {
           return { success: false, message: 'Missing Account SID or Auth Token' };
        }
        try {
          // Basic Auth for Twilio
          const auth = Buffer.from(`${config.accountSid}:${config.authToken}`).toString('base64');
          await axios.get(`https://api.twilio.com/2010-04-01/Accounts/${config.accountSid}.json`, {
            headers: { 'Authorization': `Basic ${auth}` }
          });
          return { success: true, message: 'Successfully connected to Twilio' };
        } catch (e: any) {
           throw e;
        }
      } else if (activeType === 'hubspot') {
         if (!config.accessToken) {
           return { success: false, message: 'Missing Access Token' };
         }
         try {
           await axios.get('https://api.hubapi.com/crm/v3/objects/contacts?limit=1', {
             headers: { 'Authorization': `Bearer ${config.accessToken}` }
           });
           return { success: true, message: 'Successfully connected to HubSpot' };
         } catch (e: any) {
           throw e;
         }
      } else if (activeType === 'json') {
        try {
          const content = await this.resolveFileContent(config, 'JSON');
          JSON.parse(content);
          return { success: true, message: 'Connected successfully (valid JSON)' };
        } catch (error: any) {
          return { success: false, message: error.message };
        }
      } else if (activeType === 'xml') {
        try {
          const content = await this.resolveFileContent(config, 'XML');
          const parser = new XMLParser();
          parser.parse(content);
          return { success: true, message: 'Connected successfully (valid XML)' };
        } catch (error: any) {
          return { success: false, message: error.message };
        }
      } else if (activeType === 'csv') {
        try {
          const content = await this.resolveFileContent(config, 'CSV');
          const firstLine = content.split('\n')[0]?.trim();
          if (!firstLine) {
            return { success: false, message: 'CSV file appears to be empty' };
          }
          return { success: true, message: `Connected successfully (found header: ${firstLine.slice(0, 80)})` };
        } catch (error: any) {
          return { success: false, message: error.message };
        }
      } else if (activeType === 'supabase' || config.subType === 'supabase') {
        const url = config.url || config.host;
        const key = config.serviceRoleSecret || config.anonKey;
        
        if (!url || !key) {
          return { success: false, message: 'Missing Supabase URL/Host or Key (Service Role Key recommended)' };
        }
        try {
          // Simple health check for Supabase
          const baseUrl = url.replace(/\/$/, '');
          await axios.get(`${baseUrl}/rest/v1/`, {
            headers: {
              'apikey': key,
              'Authorization': `Bearer ${key}`
            }
          });
          return { success: true, message: 'Successfully connected to Supabase' };
        } catch (e: any) {
          logger.error(`Supabase connection test failed: ${e.message}`, { url, hasKey: !!key });
          throw e;
        }
      }
      
      return { success: false, message: `Unsupported integration type: ${activeType}` };
    } catch (error: any) {
      const errorData = error.response?.data;
      logger.error(`Test connection failed for ${type}:`, errorData || error.message);
      
      let message = errorData?.error_description || errorData?.error || error.message;
      
      // Enhanced error messages for Salesforce
      if (type === 'salesforce' && errorData?.error === 'invalid_grant') {
         message += ' (The authentication code or refresh token may be invalid or expired. Please try reconnecting.)';
      }

      if (type === 'salesforce' && errorData?.error === 'invalid_client') {
         message += ' (Check your Consumer Key and Secret. Ensure the Connected App is enabled.)';
      }

      return { 
        success: false, 
        message
      };
    }
  }
}

export const integrationService = new IntegrationService();
