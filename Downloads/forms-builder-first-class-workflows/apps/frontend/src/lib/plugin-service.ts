import { api } from './api';
import { Plugin, PluginInstallation } from '@/types/plugin';

export type { Plugin, PluginInstallation };

export const pluginApi = {
  getAll: async (tenantId?: string) => {
    const params = tenantId ? { tenantId } : {};
    const response = await api.get('/plugins', { params });
    return response.data;
  },

  getById: async (id: string) => {
    const response = await api.get(`/plugins/${id}`);
    return response.data;
  },

  create: async (data: any) => {
    const response = await api.post('/plugins', data);
    return response.data;
  },

  update: async (id: string, data: any) => {
    const response = await api.put(`/plugins/${id}`, data);
    return response.data;
  },

  delete: async (id: string) => {
    await api.delete(`/plugins/${id}`);
  },

  install: async (pluginId: string, tenantId: string, data: { isEnabled?: boolean, settings?: any }) => {
    const response = await api.post(`/plugins/${pluginId}/install`, {
      tenantId,
      ...data
    });
    return response.data;
  },

  upload: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    // We must unset Content-Type to let the browser set it with the correct boundary
    // By passing undefined, we override the default 'application/json' from the api instance
    // and let the browser/axios detect FormData and set the header + boundary.
    const response = await api.post('/plugins/upload', formData, {
      headers: {
        'Content-Type': undefined
      }
    });
    return response.data;
  },

  installPackage: async (file: File) => {
    const formData = new FormData();
    formData.append('package', file);
    const response = await api.post('/plugins/package', formData, {
      headers: {
        'Content-Type': undefined
      }
    });
    return response.data;
  }
};
