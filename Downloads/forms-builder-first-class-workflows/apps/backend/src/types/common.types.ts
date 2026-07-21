export interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

export interface Timestamps {
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

export interface SoftDelete {
  deletedAt?: Date | null;
}

export interface Auditable {
  createdBy?: string;
  updatedBy?: string;
  deletedBy?: string;
}

export interface Versioned {
  version: number;
}

export interface TenantScoped {
  tenantId: string;
}

export interface UserScoped {
  userId: string;
}

export interface Status {
  status: 'active' | 'inactive' | 'pending' | 'archived' | 'suspended';
}

export interface Publishable {
  publishedAt?: Date | null;
  isPublished: boolean;
}

export interface Searchable {
  searchableText?: string;
}

export interface Sortable {
  sortOrder?: number;
}

export interface Identifiable {
  id: string;
}

export interface Named {
  name: string;
}

export interface Described {
  description?: string;
}

export interface Slugged {
  slug: string;
}

export interface Metadata {
  metadata?: Record<string, any>;
}

export type WithTimestamps<T> = T & Timestamps;

export type WithSoftDelete<T> = T & SoftDelete;

export type WithAuditable<T> = T & Auditable;

export type WithVersioned<T> = T & Versioned;

export type WithTenantScoped<T> = T & TenantScoped;

export type WithUserScoped<T> = T & UserScoped;

export type WithStatus<T> = T & Status;

export type WithPublishable<T> = T & Publishable;

export type WithMetadata<T> = T & Metadata;
