import { api } from './api';
import { Plugin, PluginInstallation } from '@/types/plugin';

export type { Plugin, PluginInstallation };

export const pluginApi = {
  // "My Organization's Plugins" - only the caller's own org's plugins.
  getAll: async (tenantId?: string) => {
    const params: Record<string, string> = { scope: 'mine', ...(tenantId ? { tenantId } : {}) };
    const response = await api.get('/plugins', { params });
    return response.data;
  },

  // The Store - official plugins plus any plugin an org has opted to share.
  getStore: async (tenantId?: string) => {
    const params = tenantId ? { tenantId } : {};
    const response = await api.get('/plugins/store', { params });
    return response.data;
  },

  // Every plugin currently enabled for this tenant, regardless of who owns it - what's
  // actually installed and usable right now, so it can be shown (and uninstalled) in one
  // place instead of only visible on the Store page itself.
  getInstalled: async (tenantId: string) => {
    const response = await api.get('/plugins/installed', { params: { tenantId } });
    return response.data as Plugin[];
  },

  // Public, unauthenticated - the enabled form-field plugins for a given tenant, for
  // rendering plugin fields on a public form-fill page where the visitor isn't logged in.
  getPublicForTenant: async (tenantId: string) => {
    const response = await api.get(`/plugins/public/tenant/${tenantId}`);
    return response.data as Plugin[];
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
    const response = await api.post('/plugins/files/upload', formData, {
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
