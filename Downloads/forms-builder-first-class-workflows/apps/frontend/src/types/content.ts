export interface Content {
  id: string;
  title: string;
  slug: string;
  content?: string;
  excerpt?: string;
  published: boolean;
  publishedAt?: string;
  section: string;
  order: number;
  createdAt: string;
  updatedAt: string;
  images?: ContentImage[];
}

export interface ContentImage {
  id: string;
  contentId: string;
  imageId: string;
  order: number;
  image: Image;
}

export interface Image {
  id: string;
  filename: string;
  originalName: string;
  url: string;
  alt?: string;
  width?: number;
  height?: number;
  size: number;
  mimeType: string;
  uploadedAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  count?: number;
}

// Authentication types
export interface User {
  id: string;
  email: string;
  name?: string;
  role: string;
  isActive: boolean;
  organizationId?: string;
  language?: string;
  timezone?: string;
  createdAt: string;
  updatedAt: string;
  tenantMemberships?: TenantMember[];
}

export interface TenantMember {
  id: string;
  userId: string;
  tenantId: string;
  role: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  name?: string;
  organizationName?: string;
}

export interface PublicTenant {
  id: string;
  name: string;
  slug: string;
  logo?: string;
  primaryColor?: string;
  companyName?: string;
  ssoEnabled?: boolean;
}
