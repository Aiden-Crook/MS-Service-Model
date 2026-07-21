import { z } from 'zod';

// Database entity types (from Prisma)
export interface FormSettings {
  theme?: 'light' | 'dark' | 'auto';
  layout?: string;
  submitButton?: {
    text: string;
    style: string;
    position: 'left' | 'center' | 'right';
  };
  submissionPage?: {
    enabled: boolean;
    content: string;
  };
  successMessage?: string;
  errorMessage?: string;
  redirectUrl?: string;
  urlVariables?: string;
  customCss?: string;
  saveProgress?: boolean;
  multiPage?: boolean;
  showProgress?: boolean;
  accessControl?: {
    level: 'public' | 'members' | 'private' | 'authenticated';
    password?: string;
    allowedEmails?: string[];
    maxSubmissions?: number;
    submissionDeadline?: string;
    requireLogin?: boolean;
  };
  header?: {
    enabled: boolean;
    content: string;
    alignment: 'left' | 'center' | 'right';
    height?: number;
    logoUrl?: string;
  };
  footer?: {
    enabled: boolean;
    content: string;
    alignment: 'left' | 'center' | 'right';
    height?: number;
  };
  versioning?: {
    strictVersioning?: boolean;
    publicVersionSelection?: boolean;
  };
}

export interface FormEntity {
  id: string;
  title: string;
  slug?: string | null;
  description?: string | null;
  schema: {
    pages: any[];
    settings?: FormSettings;
    variables?: any[];
    [key: string]: any;
  }; // JSON form schema (Published)
  draftSchema?: {
    pages: any[];
    settings?: FormSettings;
    variables?: any[];
    [key: string]: any;
  } | null; // JSON form schema (Draft)
  settings?: any; // General form settings
  isPublished: boolean;
  publishedAt?: Date | null;
  accessType: string;
  allowedAuthTypes: string[] | null;
  enableApprovals: boolean;
  createdAt: Date;
  updatedAt: Date;
  userId: string;
  tenantId?: string | null;
  folderId?: string | null;
  deletedAt?: Date | null;
  submissionsCount?: number;
}

export interface FormSection {
  id: string;
  name?: string | null;
  title: string;
  description?: string | null;
  order?: number | null;
  columns?: any[];
  layout?: any;
  conditions?: any[];
  repeatable?: any;
  showTitle?: boolean;
}

export interface FormSubmissionEntity {
  id: string;
  formId: string;
  formVersionId?: string | null;
  data: any; // JSON submission data
  status: string;
  submittedAt: Date;
  ipAddress?: string | null;
  userAgent?: string | null;
  isTest: boolean;
  userId?: string | null;
  magicLinkToken?: string | null;
  guestEmail?: string | null;
  tokenExpires?: Date | null;
  workflowResult?: any; // Result from workflow execution
  approvals?: any[];
}

export interface FormRevisionEntity {
  id: string;
  formId: string;
  schema: any;
  createdAt: Date;
  createdBy: string;
  comment?: string | null;
}

// API request/response types
export interface CreateFormRequest {
  title: string;
  slug?: string;
  description?: string;
  schema: any;
  accessType?: string;
  allowedAuthTypes?: string[];
  enableApprovals?: boolean;
}

export interface UpdateFormRequest {
  title?: string;
  slug?: string;
  description?: string;
  schema?: any;
  settings?: FormSettings;
  isPublished?: boolean;
  accessType?: string;
  allowedAuthTypes?: string[];
  enableApprovals?: boolean;
  comment?: string; // Comment for the revision
}

export interface FormResponse {
  id: string;
  title: string;
  slug?: string | null;
  description?: string;
  schema: any;
  isPublished: boolean;
  publishedAt?: Date;
  accessType: string;
  allowedAuthTypes?: string[];
  createdAt: Date;
  updatedAt: Date;
  userId: string;
}

export interface SubmitFormRequest {
  data: any;
  assignmentId?: string;
  formVersionId?: string;
}

export interface FormSubmissionResponse {
  id: string;
  formId: string;
  data: any;
  submittedAt: Date;
  ipAddress?: string;
  userAgent?: string;
}

export interface PublishFormRequest {
  comment?: string; // Version comment
}

// Validation schemas
export const CreateFormSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title too long'),
  slug: z.string().regex(/^[a-z0-9-]+$/, 'Slug must be lowercase, alphanumeric, and hyphens only').optional(),
  description: z.string().max(1000, 'Description too long').optional(),
  schema: z.any(), // We'll validate the schema structure separately
  accessType: z.enum(['guest', 'member', 'authenticated']).optional(),
  allowedAuthTypes: z.array(z.string()).optional(),
  enableApprovals: z.boolean().optional(),
});

export const UpdateFormSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200, 'Title too long').optional(),
  slug: z.string().regex(/^[a-z0-9-]+$/, 'Slug must be lowercase, alphanumeric, and hyphens only').optional(),
  description: z.string().max(1000, 'Description too long').optional(),
  schema: z.any().optional(), // This updates the DRAFT
  settings: z.any().optional(), // Updates the settings column
  isPublished: z.boolean().optional(), // Deprecated: use Publish endpoint
  accessType: z.enum(['guest', 'member', 'authenticated']).optional(),
  allowedAuthTypes: z.array(z.string()).optional(),
  enableApprovals: z.boolean().optional(),
  comment: z.string().optional(),
});

export const PublishFormSchema = z.object({
  comment: z.string().optional(),
});

export const SubmitFormSchema = z.object({
  data: z.any(), // We'll validate form data against the schema at runtime
  assignmentId: z.string().optional(),
  formVersionId: z.string().optional(),
  isTestMode: z.boolean().optional(),
});

// Query types
export interface FormQuery {
  userId?: string;
  tenantId?: string;
  isPublished?: boolean;
  limit?: number;
  offset?: number;
}

export interface FormSubmissionQuery {
  formId?: string;
  status?: string;
  isTest?: boolean;
  search?: string;
  limit?: number;
  offset?: number;
}
