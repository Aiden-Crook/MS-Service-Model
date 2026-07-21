import { api } from './api';

export interface Approval {
  id: string;
  submissionId: string;
  stepId: string;
  stepName: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SKIPPED';
  assignedTo?: string;
  comments?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
  token?: string;
  tokenExpires?: string;
  metadata?: string;
  submission?: {
    form: {
      title: string;
    };
    data: any;
  };
}

export interface Assignment {
  id: string;
  formId: string;
  assignee: string;
  status: 'PENDING' | 'COMPLETED';
  dueDate?: string;
  metadata?: any;
  createdAt: string;
  updatedAt: string;
  form?: {
    title: string;
  };
}

export const approvalApi = {
  getMyApprovals: async () => {
    const response = await api.get<Approval[]>('/approvals/my');
    return response.data;
  },

  updateStatus: async (id: string, status: string, comments?: string) => {
    const response = await api.put<Approval>(`/approvals/${id}/status`, { status, comments });
    return response.data;
  },

  getMyAssignments: async () => {
    const response = await api.get<Assignment[]>('/assignments/my');
    return response.data;
  },
  
  startApproval: async (data: { submissionId: string; stepName: string; assignee?: string; workflowActionId: string }) => {
    const response = await api.post('/approvals/start', data);
    return response.data;
  }
};
