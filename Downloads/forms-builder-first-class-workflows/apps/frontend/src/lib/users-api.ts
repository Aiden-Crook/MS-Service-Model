import { api } from './api';

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  organizationId?: string;
  organizationName?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
}

export interface TenantMember {
    tenantId: string;
    role: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
}

export const getUsers = async () => {
  const response = await api.get<{success: boolean, data: User[]}>('/users');
  return response.data.data;
};

export const getUser = async (id: string) => {
  const response = await api.get<{success: boolean, data: User & { tenantMemberships: any[] }}>(`/users/${id}`);
  return response.data.data;
};

export const createUser = async (data: Partial<User> & { password?: string, tenantMemberships?: TenantMember[] }) => {
  try {
    const response = await api.post<{success: boolean, data: User}>('/users', data);
    return response.data.data;
  } catch (error: any) {
    throw new Error(error.response?.data?.error || 'Failed to create user');
  }
};

export const updateUser = async (id: string, data: Partial<User> & { tenantMemberships?: TenantMember[] }) => {
  try {
    const response = await api.put<{success: boolean, data: User}>(`/users/${id}`, data);
    return response.data.data;
  } catch (error: any) {
    throw new Error(error.response?.data?.error || 'Failed to update user');
  }
};

export const deleteUser = async (id: string) => {
  try {
    const response = await api.delete<{ success: boolean; message: string }>(`/users/${id}`);
    return response.data;
  } catch (error: any) {
    throw new Error(error.response?.data?.error || 'Failed to delete user');
  }
};

// Fetch tenants for a specific org
export const getOrgTenants = async (orgId: string) => {
    const response = await api.get<any>(`/organizations/${orgId}/tenants`); 
    if (response.data?.data?.tenants) {
        return response.data.data.tenants as Tenant[];
    }
    return [];
}

export const getOrganizations = async () => {
  const response = await api.get<any>('/organizations');
  if (response.data?.data?.organizations) {
    return response.data.data.organizations as Organization[];
  }
  return [];
};

