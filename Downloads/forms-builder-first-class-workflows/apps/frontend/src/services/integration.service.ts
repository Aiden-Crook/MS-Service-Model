import { api } from '@/lib/api';

export interface Integration {
  id: string;
  type: 'salesforce' | 'dynamics' | 'rest_api' | 'postgres' | 'mysql' | 'mssql' | 'google_sheets' | 'airtable' | 'graphql' | 'stripe' | 'slack' | 'discord' | 'teams' | 'twilio' | 'hubspot' | 'ftp_upload' | 'csv' | 'supabase' | 'telegram' | 'whatsapp';
  name: string;
  config: any;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

let integrationsCache: Integration[] | null = null;
let integrationsPromise: Promise<Integration[]> | null = null;

export const integrationService = {
  async getIntegrations(forceRefresh = false) {
    if (integrationsCache && !forceRefresh) {
      return integrationsCache;
    }

    if (integrationsPromise && !forceRefresh) {
      return integrationsPromise;
    }

    integrationsPromise = api.get<Integration[]>('/integrations').then(response => {
      integrationsCache = response.data;
      integrationsPromise = null;
      return response.data;
    }).catch(error => {
      integrationsPromise = null;
      throw error;
    });

    return integrationsPromise;
  },

  getAll(forceRefresh = false) {
    return this.getIntegrations(forceRefresh);
  },

  async getIntegration(id: string) {
    const response = await api.get<Integration>(`/integrations/${id}`);
    return response.data;
  },

  async createIntegration(data: { type: string; name: string; config: any }) {
    const response = await api.post<Integration>('/integrations', data);
    integrationsCache = null; // Invalidate cache
    return response.data;
  },

  async updateIntegration(id: string, data: { name?: string; config?: any }) {
    const response = await api.put<Integration>(`/integrations/${id}`, data);
    integrationsCache = null; // Invalidate cache
    return response.data;
  },

  async deleteIntegration(id: string) {
    await api.delete(`/integrations/${id}`);
    integrationsCache = null; // Invalidate cache
  },

  async testConnection(data: { type: string; config: any }) {
    const response = await api.post<{ success: boolean; message?: string }>('/integrations/test-connection', data);
    return response.data;
  },

  async getSalesforceAuthUrl(env: 'production' | 'sandbox', clientId: string, redirectUri: string, state: string) {
    const response = await api.get<{ url: string }>('/integrations/salesforce/auth-url', {
      params: { env, clientId, redirectUri, state }
    });
    return response.data;
  },

  async exchangeSalesforceCode(code: string, env: 'production' | 'sandbox', clientId: string, clientSecret: string, redirectUri: string) {
    const response = await api.post<any>('/integrations/salesforce/exchange', {
      code,
      env,
      clientId,
      clientSecret,
      redirectUri
    });
    return response.data;
  },

  async getGoogleAuthUrl(clientId: string, redirectUri: string, state: string) {
    const response = await api.get<{ url: string }>('/integrations/google/auth-url', {
      params: { clientId, redirectUri, state }
    });
    return response.data;
  },

  async exchangeGoogleCode(code: string, clientId: string, clientSecret: string, redirectUri: string) {
    const response = await api.post<any>('/integrations/google/exchange', {
      code,
      clientId,
      clientSecret,
      redirectUri
    });
    return response.data;
  },

  async getMicrosoftAuthUrl(clientId: string, redirectUri: string, state: string, tenantId?: string) {
    const response = await api.get<{ url: string }>('/integrations/microsoft/auth-url', {
      params: { clientId, redirectUri, state, tenantId }
    });
    return response.data;
  },

  async exchangeMicrosoftCode(code: string, clientId: string, clientSecret: string, redirectUri: string, tenantId?: string) {
    const response = await api.post<any>('/integrations/microsoft/exchange', {
      code,
      clientId,
      clientSecret,
      redirectUri,
      tenantId
    });
    return response.data;
  },

  async uploadFile(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post<{ success: boolean; filePath: string }>('/integrations/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  async fetchData(integrationId: string, params?: { query?: string, filters?: any[], distinct?: boolean, limit?: number }, options?: { skipAuthRedirect?: boolean }) {
    const response = await api.post<any[]>(`/integrations/${integrationId}/fetch-data`, params, options as any);
    return response.data;
  }
};
