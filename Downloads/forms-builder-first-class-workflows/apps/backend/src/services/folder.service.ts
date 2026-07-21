import { folderRepository } from '../repositories/folder.repository';
import { FolderEntity, CreateFolderRequest, UpdateFolderRequest } from '../types/folder.types';
import { logger } from '../utils/logger';

export class FolderService {
  async createFolder(userId: string, data: CreateFolderRequest, tenantId?: string): Promise<FolderEntity> {
    try {
      // Check if parent folder exists and belongs to user (if parentId provided)
      if (data.parentId) {
        const parentFolder = await folderRepository.findById(data.parentId);
        if (!parentFolder || parentFolder.userId !== userId) {
          throw new Error('Parent folder not found or access denied');
        }
        // Inherit tenantId from parent if not provided (or enforce consistency)
        // If parent is in a tenant, child must be in same tenant.
        if (parentFolder.tenantId && tenantId && parentFolder.tenantId !== tenantId) {
             throw new Error('Folder cannot be created in a different tenant than its parent');
        }
        // Ideally use parent's tenantId if parentId is set
        if (parentFolder.tenantId) {
            tenantId = parentFolder.tenantId;
        }
      }

      // Get the next order number for the folder
      const siblings = data.parentId
        ? await this.getChildFolders(userId, data.parentId)
        : await this.getRootFolders(userId, tenantId);

      const nextOrder = siblings.length;

      const folder = await folderRepository.create({
        name: data.name,
        userId,
        parentId: data.parentId,
        color: data.color,
        order: nextOrder,
        tenantId
      });

      logger.info('Folder created', { folderId: folder.id, userId, name: folder.name });
      return folder;
    } catch (error) {
      logger.error('Create folder error:', error);
      throw error;
    }
  }

  async getFolderById(id: string, userId: string): Promise<FolderEntity | null> {
    const folder = await folderRepository.findById(id);
    if (!folder || folder.userId !== userId) {
      return null;
    }
    return folder;
  }

  async getUserFolders(userId: string, tenantId?: string): Promise<FolderEntity[]> {
    // If we have a tenantId, we should generally show all folders in that tenant to valid members
    // But if we want to maintain "my folders" vs "shared", we need to decide.
    // For now, let's stick to the requested fix: "Folders aren't showing under the tenancies between users with access"
    // This implies if I am in a tenancy, I should see the folders there.
    if (tenantId) {
      return await folderRepository.findByTenantId(tenantId);
    }
    return await folderRepository.findByUserId(userId, tenantId);
  }

  async getRootFolders(userId: string, tenantId?: string): Promise<FolderEntity[]> {
    const allFolders = await folderRepository.findByUserId(userId, tenantId);
    return allFolders.filter(folder => !folder.parentId);
  }

  async getChildFolders(userId: string, parentId: string): Promise<FolderEntity[]> {
    const parentFolder = await folderRepository.findById(parentId);
    if (!parentFolder || parentFolder.userId !== userId) {
      return [];
    }
    return parentFolder.children || [];
  }

  async updateFolder(id: string, userId: string, data: UpdateFolderRequest): Promise<FolderEntity | null> {
    try {
      // Check if folder exists and belongs to user
      const existingFolder = await folderRepository.findById(id);
      if (!existingFolder || existingFolder.userId !== userId) {
        throw new Error('Folder not found or access denied');
      }

      // Check if new parent folder exists and belongs to user (if parentId provided)
      if (data.parentId) {
        const parentFolder = await folderRepository.findById(data.parentId);
        if (!parentFolder || parentFolder.userId !== userId) {
          throw new Error('Parent folder not found or access denied');
        }
        // Prevent circular references
        if (data.parentId === id) {
          throw new Error('Cannot set folder as its own parent');
        }
      }

      const folder = await folderRepository.update(id, data);
      logger.info('Folder updated', { folderId: id, userId, changes: data });
      return folder;
    } catch (error) {
      logger.error('Update folder error:', error);
      throw error;
    }
  }

  async deleteFolder(id: string, userId: string): Promise<boolean> {
    try {
      // Check if folder exists and belongs to user
      const folder = await folderRepository.findById(id);
      if (!folder || folder.userId !== userId) {
        throw new Error('Folder not found or access denied');
      }

      // Check if folder has children or forms
      if ((folder.children && folder.children.length > 0) || (folder.forms && folder.forms.length > 0)) {
        throw new Error('Cannot delete folder with children or forms. Move them first.');
      }

      const result = await folderRepository.delete(id);
      if (result) {
        logger.info('Folder deleted', { folderId: id, userId, name: folder.name });
      }
      return result;
    } catch (error) {
      logger.error('Delete folder error:', error);
      throw error;
    }
  }

  async moveFormToFolder(formId: string, folderId: string | null, userId: string): Promise<boolean> {
    try {
      // If moving to a folder, check if folder exists and belongs to user
      if (folderId) {
        const folder = await folderRepository.findById(folderId);
        if (!folder || folder.userId !== userId) {
          throw new Error('Folder not found or access denied');
        }
      }

      // Check if form belongs to user
      const formRepo = (await import('../repositories/form.repository')).formRepository;
      const formOwner = await formRepo.getOwnerInfo(formId);
      if (!formOwner || formOwner.userId !== userId) {
        throw new Error('Form not found or access denied');
      }

      const result = await folderRepository.moveFormToFolder(formId, folderId);
      if (result) {
        logger.info('Form moved to folder', { formId, folderId, userId });
      }
      return result;
    } catch (error) {
      logger.error('Move form to folder error:', error);
      throw error;
    }
  }
}

export const folderService = new FolderService();
