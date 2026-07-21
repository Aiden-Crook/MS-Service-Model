import { prisma } from '../lib/prisma';
import { FolderEntity } from '../types/folder.types';

export class FolderRepository {
  async create(data: {
    name: string;
    userId: string;
    parentId?: string;
    color?: string;
    order?: number;
    tenantId?: string;
  }): Promise<FolderEntity> {
    return await prisma.folder.create({
      data: {
        name: data.name,
        userId: data.userId,
        parentId: data.parentId,
        color: data.color,
        order: data.order || 0,
        tenantId: data.tenantId,
      },
      include: {
        children: {
          include: {
            children: true,
            forms: {
              select: {
                id: true,
                title: true,
                description: true,
                isPublished: true,
                createdAt: true,
                updatedAt: true,
              },
            },
            _count: {
              select: {
                forms: true,
                children: true,
              },
            },
          },
        },
        forms: {
          select: {
            id: true,
            title: true,
            description: true,
            isPublished: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        _count: {
          select: {
            forms: true,
            children: true,
          },
        },
      },
    });
  }

  async findById(id: string): Promise<FolderEntity | null> {
    return await prisma.folder.findUnique({
      where: { id },
      include: {
        children: {
          include: {
            children: true,
            forms: {
              select: {
                id: true,
                title: true,
                description: true,
                isPublished: true,
                createdAt: true,
                updatedAt: true,
              },
            },
            _count: {
              select: {
                forms: true,
                children: true,
              },
            },
          },
        },
        forms: {
          select: {
            id: true,
            title: true,
            description: true,
            isPublished: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        _count: {
          select: {
            forms: true,
            children: true,
          },
        },
      },
    });
  }

  async findByUserId(userId: string, tenantId?: string): Promise<FolderEntity[]> {
    return await prisma.folder.findMany({
      where: { 
        userId, 
        parentId: null,
        tenantId: tenantId
      }, // Only get root folders
      orderBy: { order: 'asc' },
      include: {
        children: {
          include: {
            children: true,
            forms: {
              select: {
                id: true,
                title: true,
                description: true,
                isPublished: true,
                createdAt: true,
                updatedAt: true,
              },
            },
            _count: {
              select: {
                forms: true,
                children: true,
              },
            },
          },
          orderBy: { order: 'asc' },
        },
        forms: {
          select: {
            id: true,
            title: true,
            description: true,
            isPublished: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        _count: {
          select: {
            forms: true,
            children: true,
          },
        },
      },
    });
  }

  async findByTenantId(tenantId: string): Promise<FolderEntity[]> {
    return await prisma.folder.findMany({
      where: { 
        tenantId, 
        parentId: null
      }, // Only get root folders
      orderBy: { order: 'asc' },
      include: {
        children: {
          include: {
            children: true,
            forms: {
              select: {
                id: true,
                title: true,
                description: true,
                isPublished: true,
                createdAt: true,
                updatedAt: true,
              },
            },
            _count: {
              select: {
                forms: true,
                children: true,
              },
            },
          },
          orderBy: { order: 'asc' },
        },
        forms: {
          select: {
            id: true,
            title: true,
            description: true,
            isPublished: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        _count: {
          select: {
            forms: true,
            children: true,
          },
        },
      },
    });
  }

  async update(id: string, data: Partial<{
    name: string;
    parentId: string;
    color: string;
    order: number;
  }>): Promise<FolderEntity | null> {
    try {
      return await prisma.folder.update({
        where: { id },
        data,
        include: {
          children: {
            include: {
              children: true,
              forms: {
                select: {
                  id: true,
                  title: true,
                  description: true,
                  isPublished: true,
                  createdAt: true,
                  updatedAt: true,
                },
              },
              _count: {
                select: {
                  forms: true,
                  children: true,
                },
              },
            },
          },
          forms: {
            select: {
              id: true,
              title: true,
              description: true,
              isPublished: true,
              createdAt: true,
              updatedAt: true,
            },
          },
          _count: {
            select: {
              forms: true,
              children: true,
            },
          },
        },
      });
    } catch (error) {
      return null;
    }
  }

  async delete(id: string): Promise<boolean> {
    try {
      await prisma.folder.delete({
        where: { id },
      });
      return true;
    } catch (error) {
      return false;
    }
  }

  async moveFormToFolder(formId: string, folderId: string | null): Promise<boolean> {
    try {
      await prisma.form.update({
        where: { id: formId },
        data: { folderId },
      });
      return true;
    } catch (error) {
      return false;
    }
  }
}

export const folderRepository = new FolderRepository();
