import { api } from './api';

export interface FormStylePreset {
  id: string;
  name: string;
  description?: string | null;
  style: Record<string, any>;
  organizationId: string | null;
  createdAt: string;
  updatedAt: string;
}

export const formStylePresetApi = {
  async list(): Promise<FormStylePreset[]> {
    const response = await api.get<FormStylePreset[]>('/form-style-presets');
    return response.data;
  },

  async create(data: { name: string; description?: string; style: Record<string, any>; official?: boolean }): Promise<FormStylePreset> {
    const response = await api.post<FormStylePreset>('/form-style-presets', data);
    return response.data;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/form-style-presets/${id}`);
  },
};
