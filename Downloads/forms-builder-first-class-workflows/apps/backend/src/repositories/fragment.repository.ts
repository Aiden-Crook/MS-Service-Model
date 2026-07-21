import { prisma } from '../lib/prisma';
import { FragmentEntity } from '../types/fragment.types';

export class FragmentRepository {
  private prisma = prisma;

  constructor() {}

  async create(data: {
    name: string;
    description?: string;
    schema: any;
    category?: string;
    isPublic?: boolean;
    tags?: string;
    userId: string;
  }): Promise<FragmentEntity> {
    return this.prisma.fragment.create({
      data: {
        name: data.name,
        description: data.description,
        schema: data.schema,
        category: data.category,
        isPublic: data.isPublic ?? false,
        tags: data.tags,
        userId: data.userId,
      },
    });
  }

  async findById(id: string): Promise<FragmentEntity | null> {
    return this.prisma.fragment.findUnique({
      where: { id },
    });
  }

  async findByUserId(userId: string): Promise<FragmentEntity[]> {
    return this.prisma.fragment.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findPublic(): Promise<FragmentEntity[]> {
    return this.prisma.fragment.findMany({
      where: { isPublic: true },
      include: { user: { select: { name: true, email: true } } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findByCategory(category: string, userId?: string): Promise<FragmentEntity[]> {
    const where: any = { category };
    if (userId) {
      where.OR = [
        { userId },
        { isPublic: true }
      ];
    } else {
      where.isPublic = true;
    }

    return this.prisma.fragment.findMany({
      where,
      include: { user: { select: { name: true } } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async searchByName(name: string, userId?: string): Promise<FragmentEntity[]> {
    const where: any = {
      name: {
        contains: name,
        mode: 'insensitive',
      },
    };

    if (userId) {
      where.OR = [
        { userId },
        { isPublic: true }
      ];
    } else {
      where.isPublic = true;
    }

    return this.prisma.fragment.findMany({
      where,
      include: { user: { select: { name: true } } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async searchByTags(tags: string[], userId?: string): Promise<FragmentEntity[]> {
    const where: any = {
      tags: {
        contains: tags.join(','),
      },
    };

    if (userId) {
      where.OR = [
        { userId },
        { isPublic: true }
      ];
    } else {
      where.isPublic = true;
    }

    return this.prisma.fragment.findMany({
      where,
      include: { user: { select: { name: true } } },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async update(
    id: string,
    data: Partial<{
      name: string;
      description: string;
      schema: any;
      category: string;
      isPublic: boolean;
      tags: string;
    }>
  ): Promise<FragmentEntity> {
    return this.prisma.fragment.update({
      where: { id },
      data,
    });
  }

  async delete(id: string): Promise<FragmentEntity> {
    return this.prisma.fragment.delete({
      where: { id },
    });
  }

  async duplicate(id: string, userId: string, newName: string): Promise<FragmentEntity> {
    const original = await this.findById(id);
    if (!original) {
      throw new Error('Fragment not found');
    }

    return this.prisma.fragment.create({
      data: {
        name: newName,
        description: original.description,
        schema: original.schema,
        category: original.category,
        isPublic: false, // Duplicates are private by default
        tags: original.tags,
        userId,
      },
    });
  }

  async countByUserId(userId: string): Promise<number> {
    return this.prisma.fragment.count({
      where: { userId },
    });
  }

  async getCategories(userId?: string): Promise<string[]> {
    const where: any = { category: { not: null } };
    if (userId) {
      where.OR = [
        { userId },
        { isPublic: true }
      ];
    } else {
      where.isPublic = true;
    }

    const categories = await this.prisma.fragment.findMany({
      where,
      select: { category: true },
      distinct: ['category'],
    });

    return categories
      .map(c => c.category)
      .filter((c): c is string => c !== null)
      .sort();
  }
}
