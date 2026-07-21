import { api } from '@/lib/api';

export interface DataSource {
  id: string;
  name: string;
  description?: string;
  integrationId: string;
  config: any;
  entities?: any;
  tenantId: string;
  createdAt: string;
  updatedAt: string;
  integration?: {
    id: string;
    name: string;
    type: string;
  };
}

export interface CreateDataSourceRequest {
  name: string;
  description?: string;
  integrationId?: string;
  config: any;
  entities?: any;
}

export interface UpdateDataSourceRequest {
  name?: string;
  description?: string;
  config?: any;
  entities?: any;
}

let dataSourcesCache: DataSource[] | null = null;
let dataSourcesPromise: Promise<DataSource[]> | null = null;

export const dataSourceService = {
  getAll: async (forceRefresh = false, options?: { skipAuthRedirect?: boolean }): Promise<DataSource[]> => {
    if (dataSourcesCache && !forceRefresh) {
      return dataSourcesCache;
    }

    if (dataSourcesPromise && !forceRefresh) {
      return dataSourcesPromise;
    }

    dataSourcesPromise = api.get('/data-sources', options as any).then(response => {
      dataSourcesCache = response.data;
      dataSourcesPromise = null;
      return response.data;
    }).catch(error => {
      dataSourcesPromise = null;
      throw error;
    });

    return dataSourcesPromise;
  },

  getById: async (id: string): Promise<DataSource> => {
    const response = await api.get(`/data-sources/${id}`);
    return response.data;
  },

  create: async (data: CreateDataSourceRequest): Promise<DataSource> => {
    const response = await api.post('/data-sources', data);
    dataSourcesCache = null; // Invalidate cache
    return response.data;
  },

  update: async (id: string, data: UpdateDataSourceRequest): Promise<DataSource> => {
    const response = await api.put(`/data-sources/${id}`, data);
    dataSourcesCache = null; // Invalidate cache
    return response.data;
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/data-sources/${id}`);
    dataSourcesCache = null; // Invalidate cache
  },

  execute: async (id: string, params?: any, options?: { skipAuthRedirect?: boolean }): Promise<any[]> => {
    const response = await api.get(`/data-sources/${id}/execute`, { 
      params,
      ...options 
    } as any);
    return response.data;
  },

  discoverSchema: async (id: string | undefined, config?: any, integrationId?: string) => {
    const url = id ? `/data-sources/${id}/schema/discover` : '/data-sources/schema/discover';
    const response = await api.post(url, { config, integrationId });
    return response.data;
  },

  saveSchema: async (id: string, entities: any) => {
    const response = await api.put(`/data-sources/${id}/schema`, { entities });
    return response.data;
  }
};
