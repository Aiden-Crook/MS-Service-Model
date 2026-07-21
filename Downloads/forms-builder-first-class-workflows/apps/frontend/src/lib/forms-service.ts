import { api } from '@/lib/api';
import { FormSchema, FormRevision, FormSubmission } from '@/types/form-builder';

export type AccessType = 'guest' | 'member';
export type AuthType = 'postgres' | 'oauth' | 'session';

export interface FormSummary {
  id: string;
  title: string;
  slug?: string;
  description?: string;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  userId: string;
  folderId?: string;
  submissionsCount?: number;
  accessType?: AccessType;
  enableApprovals?: boolean;
}

export interface FormSettings {
  theme?: 'light' | 'dark' | 'auto';
  accessControl?: {
    level: 'public' | 'members' | 'private' | 'authenticated';
    password?: string;
    allowedEmails?: string[];
    maxSubmissions?: number;
    submissionDeadline?: string;
    requireLogin?: boolean;
  };
  [key: string]: any;
}

export interface FormDetails extends FormSummary {
  schema: FormSchema;
  draftSchema?: FormSchema;
  settings?: FormSettings;
  allowedAuthTypes?: AuthType[];
}

export interface CreateFormRequest {
  title: string;
  slug?: string;
  description?: string;
  schema: FormSchema;
  settings?: FormSettings;
  accessType?: AccessType;
  allowedAuthTypes?: AuthType[];
  enableApprovals?: boolean;
}

export interface UpdateFormRequest {
  title?: string;
  slug?: string;
  description?: string;
  schema?: FormSchema;
  settings?: FormSettings;
  isPublished?: boolean;
  accessType?: AccessType;
  allowedAuthTypes?: AuthType[];
  comment?: string;
  enableApprovals?: boolean;
}

export interface FormSchedule {
  id: string;
  formId: string;
  name?: string;
  frequency: string;
  cronExpression?: string;
  time?: string;
  dayOfWeek?: number;
  dayOfMonth?: number;
  isEnabled: boolean;
  lastRun?: string;
  nextRun?: string;
  data?: any;
}

export interface CreateScheduleRequest {
  name?: string;
  frequency: string;
  cronExpression?: string;
  time?: string;
  dayOfWeek?: number;
  dayOfMonth?: number;
  isEnabled?: boolean;
  data?: any;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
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
    return response.data.draftSchema || response.data.schema;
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
    console.log('[FormsApi] Updating form:', id, data);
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

  // Submit form data
  async submitForm(id: string, data: Record<string, any>): Promise<FormSubmission> {
    const response = await api.post<FormSubmission>(`/forms/${id}/submit`, { data });
    return response.data;
  }

  // Get form submissions
  async getFormSubmissions(id: string, params: { limit?: number; offset?: number; status?: string; search?: string } = {}): Promise<PaginatedResponse<FormSubmission>> {
    const response = await api.get<PaginatedResponse<FormSubmission>>(`/forms/${id}/submissions`, {
      params
    });
    return response.data;
  }

  // Get submission count
  async getSubmissionCount(id: string): Promise<{ count: number }> {
    const response = await api.get<{ count: number }>(`/forms/${id}/submissions/count`);
    return response.data;
  }

  // Get form revisions
  async getFormRevisions(id: string): Promise<FormRevision[]> {
    const response = await api.get<FormRevision[]>(`/forms/${id}/revisions`);
    return response.data;
  }

  // Restore a revision
  async restoreRevision(id: string, revisionId: string): Promise<FormDetails> {
    const response = await api.post<FormDetails>(`/forms/${id}/revisions/${revisionId}/restore`, {});
    return response.data;
  }

  // Delete a submission
  async deleteSubmission(submissionId: string): Promise<void> {
    await api.delete(`/forms/submissions/${submissionId}`);
  }

  // Get My Submissions
  async getMySubmissions(params: { limit?: number; offset?: number; status?: string; search?: string; formId?: string } = {}): Promise<PaginatedResponse<FormSubmission>> {
    const response = await api.get<PaginatedResponse<FormSubmission>>('/forms/submissions', {
      params
    });
    return response.data;
  }

  // Get form schedules
  async getFormSchedules(id: string): Promise<FormSchedule[]> {
    const response = await api.get<FormSchedule[]>(`/forms/${id}/schedules`);
    return response.data;
  }

  // Create schedule
  async createFormSchedule(id: string, data: CreateScheduleRequest): Promise<FormSchedule> {
    const response = await api.post<FormSchedule>(`/forms/${id}/schedules`, data);
    return response.data;
  }

  // Update schedule
  async updateFormSchedule(scheduleId: string, data: Partial<CreateScheduleRequest>): Promise<FormSchedule> {
    const response = await api.put<FormSchedule>(`/forms/schedules/${scheduleId}`, data);
    return response.data;
  }

  // Delete schedule
  async deleteFormSchedule(scheduleId: string): Promise<void> {
    await api.delete(`/forms/schedules/${scheduleId}`);
  }
}

export const formsApi = new FormsApiService();
