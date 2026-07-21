export interface Content {
  id: string;
  title: string;
  slug: string;
  content?: string | null;
  excerpt?: string | null;
  published: boolean;
  publishedAt?: Date | null;
  section: string;
  order: number;
  createdAt: Date;
  updatedAt: Date;
  tenantId?: string | null;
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
  alt?: string | null;
  width?: number | null;
  height?: number | null;
  size: number;
  mimeType: string;
  uploadedAt: Date;
  tenantId?: string | null;
}

export interface Document {
  id: string;
  filename: string;
  originalName: string;
  url: string;
  content?: Buffer | null;
  base64Data?: string | null;
  size: number;
  mimeType: string;
  type: string;
  uploadedAt: Date;
  userId?: string | null;
  tenantId?: string | null;
  submissionId?: string | null;
}

export interface CreateContentInput {
  title: string;
  slug: string;
  content?: string;
  excerpt?: string;
  published?: boolean;
  section: string;
  order?: number;
  tenantId?: string;
  images?: { imageId: string; order: number }[];
}

export interface UpdateContentInput {
  title?: string;
  slug?: string;
  content?: string;
  excerpt?: string;
  published?: boolean;
  section?: string;
  order?: number;
  tenantId?: string; // For verification
  images?: { imageId: string; order: number }[];
}
