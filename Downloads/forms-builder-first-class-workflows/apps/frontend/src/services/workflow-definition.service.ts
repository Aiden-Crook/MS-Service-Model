import { api } from '@/lib/api';
import { WorkflowDefinition } from '@/types/workflow';

export const workflowDefinitionService = {
  async list(tenantId?: string) {
    const params = tenantId ? { tenantId } : {};
    const response = await api.get<WorkflowDefinition[]>('/workflows/definitions', { params });
    return response.data;
  },

  async get(id: string) {
    const response = await api.get<WorkflowDefinition>(`/workflows/definitions/${id}`);
    return response.data;
  },

  async create(data: Partial<WorkflowDefinition>) {
    const response = await api.post<WorkflowDefinition>('/workflows/definitions', data);
    return response.data;
  },

  async update(id: string, data: Partial<WorkflowDefinition>) {
    const response = await api.put<WorkflowDefinition>(`/workflows/definitions/${id}`, data);
    return response.data;
  },

  async delete(id: string) {
    await api.delete(`/workflows/definitions/${id}`);
  },

  async execute(id: string, data: any) {
    const response = await api.post(`/workflows/definitions/${id}/execute`, { data });
    return response.data;
  }
};
