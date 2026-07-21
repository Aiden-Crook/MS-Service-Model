import { api } from '@/lib/api';
import { FormSection } from '@/types/form-builder';

export interface FragmentSummary {
  id: string;
  name: string;
  description?: string;
  category?: string;
  isPublic: boolean;
  tags?: string;
  createdAt: string;
  updatedAt: string;
  authorName?: string;
}

export interface Fragment {
  id: string;
  name: string;
  description?: string;
  schema: {
    id: string;
    name: string;
    description?: string;
    sections: FormSection[];
    version?: string;
    tags?: string[];
  };
  category?: string;
  isPublic: boolean;
  tags?: string;
  createdAt: string;
  updatedAt: string;
  userId: string;
  authorName?: string;
}

export interface CreateFragmentRequest {
  name: string;
  description?: string;
  schema: {
    id: string;
    name: string;
    description?: string;
    sections: FormSection[];
    version?: string;
    tags?: string[];
  };
  category?: string;
  isPublic?: boolean;
  tags?: string;
}

export interface UpdateFragmentRequest {
  name?: string;
  description?: string;
  schema?: {
    id: string;
    name: string;
    description?: string;
    sections: FormSection[];
    version?: string;
    tags?: string[];
  };
  category?: string;
  isPublic?: boolean;
  tags?: string;
}

export interface FragmentSearchFilters {
  category?: string;
  tags?: string[];
  isPublic?: boolean;
  search?: string;
}

class FragmentsApiService {
  async createFragment(data: CreateFragmentRequest): Promise<FragmentSummary> {
    const response = await api.post<FragmentSummary>('/fragments', data);
    return response.data;
  }

  async getFragment(id: string): Promise<Fragment> {
    const response = await api.get<Fragment>(`/fragments/${id}`);
    return response.data;
  }

  async getUserFragments(): Promise<Fragment[]> {
    const response = await api.get<Fragment[]>('/fragments/my');
    return response.data;
  }

  async getAvailableFragments(): Promise<FragmentSummary[]> {
    const response = await api.get<FragmentSummary[]>('/fragments/available');
    return response.data;
  }

  async searchFragments(filters: FragmentSearchFilters): Promise<FragmentSummary[]> {
    const params = new URLSearchParams();

    if (filters.category) params.append('category', filters.category);
    if (filters.isPublic !== undefined) params.append('isPublic', filters.isPublic.toString());
    if (filters.search) params.append('search', filters.search);
    if (filters.tags && filters.tags.length > 0) {
      filters.tags.forEach(tag => params.append('tags', tag));
    }

    const queryString = params.toString();
    const endpoint = queryString ? `/fragments/search?${queryString}` : '/fragments/available';

    const response = await api.get<FragmentSummary[]>(endpoint);
    return response.data;
  }

  async updateFragment(id: string, data: UpdateFragmentRequest): Promise<FragmentSummary> {
    const response = await api.put<FragmentSummary>(`/fragments/${id}`, data);
    return response.data;
  }

  async deleteFragment(id: string): Promise<{ message: string; id: string; name: string }> {
    const response = await api.delete<{ message: string; id: string; name: string }>(`/fragments/${id}`);
    return response.data;
  }

  async duplicateFragment(id: string, newName: string): Promise<FragmentSummary> {
    const response = await api.post<FragmentSummary>(`/fragments/${id}/duplicate`, { newName });
    return response.data;
  }

  async publishFragment(id: string, isPublic: boolean): Promise<{ id: string; name: string; isPublic: boolean; updatedAt: string }> {
    const response = await api.patch<{ id: string; name: string; isPublic: boolean; updatedAt: string }>(`/fragments/${id}/publish`, { isPublic });
    return response.data;
  }

  async getCategories(): Promise<{ categories: string[] }> {
    const response = await api.get<{ categories: string[] }>('/fragments/categories');
    return response.data;
  }
}

export const fragmentsApi = new FragmentsApiService();
