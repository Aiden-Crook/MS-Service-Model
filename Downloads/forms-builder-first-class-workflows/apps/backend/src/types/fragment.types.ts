import { FormSection } from './form.types';

export interface FragmentEntity {
  id: string;
  name: string;
  description?: string | null;
  schema: any; // JSON structure
  category?: string | null;
  isPublic: boolean;
  tags?: string | null;
  createdAt: Date;
  updatedAt: Date;
  userId: string;
  user?: {
    name?: string | null;
    email?: string;
  };
}

export interface FragmentSchema {
  id: string;
  name: string;
  description?: string;
  sections: FormSection[]; // Reusable sections that can be inserted into forms
  version?: string;
  tags?: string[];
}

export interface CreateFragmentRequest {
  name: string;
  description?: string;
  schema: FragmentSchema;
  category?: string;
  isPublic?: boolean;
  tags?: string;
}

export interface UpdateFragmentRequest {
  name?: string;
  description?: string;
  schema?: FragmentSchema;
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

export interface FragmentSummary {
  id: string;
  name: string;
  description?: string | null;
  category?: string | null;
  isPublic: boolean;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
  userId: string;
  authorName?: string | null;
}
