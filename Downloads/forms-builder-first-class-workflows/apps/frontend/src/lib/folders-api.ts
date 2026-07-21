import { api } from '@/lib/api';

export interface FolderSummary {
  id: string;
  name: string;
  color?: string;
  order: number;
  createdAt: string;
  updatedAt: string;
  userId: string;
  parentId?: string;
  children: FolderSummary[];
  forms: Array<{
    id: string;
    title: string;
    description?: string;
    isPublished: boolean;
    createdAt: string;
    updatedAt: string;
    userId: string;
    submissionsCount?: number;
  }>;
  _count?: {
    forms: number;
    children: number;
  };
}

export interface CreateFolderRequest {
  name: string;
  parentId?: string;
  color?: string;
}

export interface UpdateFolderRequest {
  name?: string;
  parentId?: string;
  color?: string;
  order?: number;
}

class FoldersApiService {
  // Get all folders for the current user
  async getUserFolders(): Promise<FolderSummary[]> {
    const response = await api.get<FolderSummary[]>('/folders');
    return response.data;
  }

  // Get a specific folder by ID
  async getFolder(id: string): Promise<FolderSummary> {
    const response = await api.get<FolderSummary>(`/folders/${id}`);
    return response.data;
  }

  // Create a new folder
  async createFolder(data: CreateFolderRequest): Promise<FolderSummary> {
    const response = await api.post<FolderSummary>('/folders', data);
    return response.data;
  }

  // Update an existing folder
  async updateFolder(id: string, data: UpdateFolderRequest): Promise<FolderSummary> {
    const response = await api.put<FolderSummary>(`/folders/${id}`, data);
    return response.data;
  }

  // Delete a folder
  async deleteFolder(id: string): Promise<void> {
    await api.delete(`/folders/${id}`);
  }

  // Move a form to a folder
  async moveFormToFolder(formId: string, folderId: string | null): Promise<{ success: boolean }> {
    const response = await api.post<{ success: boolean }>(`/folders/move-form/${formId}`, { folderId });
    return response.data;
  }
}

export const foldersApi = new FoldersApiService();
