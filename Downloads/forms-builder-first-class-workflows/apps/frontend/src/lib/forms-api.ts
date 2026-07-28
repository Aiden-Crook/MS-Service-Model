import { api } from '@/lib/api';
import { FormSchema, FormRevision } from '@/types/form-builder';
import { offlineService } from './offline-service';

export type AccessType = 'guest' | 'member';
export type AuthType = 'postgres' | 'oauth' | 'session';

export interface FormSummary {
  id: string;
  title: string;
  description?: string;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  userId: string;
  folderId?: string;
  submissionsCount?: number;
  accessType?: AccessType;
}

export interface FormDetails extends FormSummary {
  schema: FormSchema;
  allowedAuthTypes?: AuthType[];
  enableApprovals?: boolean;
}

export interface CreateFormRequest {
  title: string;
  description?: string;
  schema: FormSchema;
  accessType?: AccessType;
  allowedAuthTypes?: AuthType[];
  enableApprovals?: boolean;
}

export interface UpdateFormRequest {
  title?: string;
  description?: string;
  schema?: FormSchema;
  isPublished?: boolean;
  accessType?: AccessType;
  allowedAuthTypes?: AuthType[];
  enableApprovals?: boolean;
  comment?: string;
}

// API Service for Forms - handles all form-related API calls
export class FormsApiService {
  // Get all forms for the current user
  async getUserForms(): Promise<FormSummary[]> {
    const response = await api.get<FormSummary[]>('/forms');
    return response.data;
  }

  // Get available forms for the current tenant (public + member if logged in)
  async getAvailableForms(): Promise<FormSummary[]> {
    const response = await api.get<FormSummary[]>('/forms/available');
    return response.data;
  }

  // Get a specific form schema (legacy support)
  async getForm(id: string): Promise<FormSchema> {
    const response = await api.get<FormDetails>(`/forms/${id}`);
    const schema = response.data.schema;
    // Older/externally-created forms may have a real `title` on the form record
    // but no `name` inside the schema blob itself, which is what the builder's
    // header actually reads - back-fill it so the builder doesn't show "Untitled Form"
    // for a form that very much has a title.
    if (!schema.name && response.data.title) {
      return { ...schema, name: response.data.title };
    }
    return schema;
  }

  // Get full form details
  async getFormDetails(id: string): Promise<FormDetails> {
    const response = await api.get<FormDetails>(`/forms/${id}`);
    return response.data;
  }


  // Create a new form
  async createForm(data: CreateFormRequest): Promise<FormDetails> {
    const response = await api.post<FormDetails>('/forms', data);
    return response.data;
  }

  // Update an existing form
  async updateForm(id: string, data: UpdateFormRequest): Promise<FormDetails> {
    const response = await api.put<FormDetails>(`/forms/${id}`, data);
    return response.data;
  }

  // Publish a form
  async publishForm(id: string, comment?: string): Promise<FormDetails> {
    const response = await api.post<FormDetails>(`/forms/${id}/publish`, { comment });
    return response.data;
  }

  // Delete a form
  async deleteForm(id: string): Promise<void> {
    await api.delete(`/forms/${id}`);
  }

  // Restore a deleted form
  async restoreForm(id: string): Promise<void> {
    await api.post(`/forms/${id}/restore`);
  }

  // Get deleted forms
  async getDeletedForms(): Promise<FormSummary[]> {
    const response = await api.get<FormSummary[]>('/forms/deleted');
    return response.data;
  }

  // Submit form data
  async submitForm(id: string, data: Record<string, any>): Promise<any> {
    // If offline, queue the submission
    if (offlineService.isOffline()) {
      console.log('[FormsApiService] Offline detected, queuing submission');
      const queueId = await offlineService.queueSubmission(id, data);
      return { 
        offline: true, 
        queueId,
        message: 'Form saved locally and will be submitted when you are back online.' 
      };
    }

    try {
      const response = await api.post(`/forms/${id}/submit`, { data });
      return response.data;
    } catch (error) {
      // If request fails due to network error, fallback to queue
      if (!window.navigator.onLine || (error as any).code === 'ERR_NETWORK') {
        // console.log('[FormsApiService] Network error, queuing submission');
        const queueId = await offlineService.queueSubmission(id, data);
        return { 
          offline: true, 
          queueId,
          message: 'Network error. Form saved locally and will be submitted when connection is restored.' 
        };
      }
      throw error;
    }
  }

  // Load a submission an approver sent back for revision, via its single-use token
  async getRevision(id: string, token: string): Promise<any> {
    const response = await api.get(`/forms/${id}/revision`, { params: { token } });
    return response.data;
  }

  // Resubmit a revised submission; re-enters the approval chain at the step that returned it
  async submitRevision(id: string, token: string, data: Record<string, any>): Promise<any> {
    const response = await api.post(`/forms/${id}/revision`, { token, data });
    return response.data;
  }

  // Get form submissions
  async getFormSubmissions(id: string, limit = 50, offset = 0): Promise<any[]> {
    const response = await api.get<any[]>(`/forms/${id}/submissions`, {
      params: { limit, offset }
    });
    return response.data;
  }

  // Delete a submission
  async deleteSubmission(submissionId: string): Promise<void> {
    await api.delete(`/forms/submissions/${submissionId}`);
  }

  // Get form revisions
  async getFormRevisions(id: string): Promise<FormRevision[]> {
    const response = await api.get<FormRevision[]>(`/forms/${id}/revisions`);
    return response.data;
  }

  // Get submission count
  async getSubmissionCount(id: string): Promise<{ count: number }> {
    const response = await api.get<{ count: number }>(`/forms/${id}/submissions/count`);
    return response.data;
  }

  // Restore a revision
  async restoreRevision(id: string, revisionId: string): Promise<FormDetails> {
    const response = await api.post<FormDetails>(`/forms/${id}/revisions/${revisionId}/restore`, {});
    return response.data;
  }

}

export const formsApi = new FormsApiService();
