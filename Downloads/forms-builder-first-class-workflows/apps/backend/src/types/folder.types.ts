import { z } from 'zod';

export const CreateFolderSchema = z.object({
  name: z.string().min(1, 'Folder name is required').max(100, 'Folder name too long'),
  parentId: z.string().optional(),
  color: z.string().optional(),
});

export const UpdateFolderSchema = z.object({
  name: z.string().min(1, 'Folder name is required').max(100, 'Folder name too long').optional(),
  parentId: z.string().optional(),
  color: z.string().optional(),
  order: z.number().optional(),
});

export type CreateFolderRequest = z.infer<typeof CreateFolderSchema>;
export type UpdateFolderRequest = z.infer<typeof UpdateFolderSchema>;

export interface FolderEntity {
  id: string;
  name: string;
  color?: string | null;
  order: number;
  createdAt: Date;
  updatedAt: Date;
  userId: string;
  tenantId?: string | null;
  parentId?: string | null;
  children?: FolderEntity[];
  forms?: Array<{
    id: string;
    title: string;
    description?: string | null;
    isPublished: boolean;
    createdAt: Date;
    updatedAt: Date;
  }>;
  _count?: {
    forms: number;
    children: number;
  };
}
