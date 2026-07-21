import { FragmentRepository } from '../repositories/fragment.repository';
import { FragmentEntity, FragmentSchema, CreateFragmentRequest, UpdateFragmentRequest, FragmentSearchFilters, FragmentSummary } from '../types/fragment.types';

export class FragmentService {
  constructor(private fragmentRepository: FragmentRepository) {}

  async createFragment(userId: string, data: CreateFragmentRequest): Promise<FragmentEntity> {
    // Validate fragment schema
    this.validateFragmentSchema(data.schema);

    return this.fragmentRepository.create({
      name: data.name,
      description: data.description,
      schema: JSON.stringify(data.schema),
      category: data.category,
      isPublic: data.isPublic ?? false,
      tags: data.tags,
      userId,
    });
  }

  async getFragmentById(id: string, userId?: string): Promise<FragmentEntity | null> {
    const fragment = await this.fragmentRepository.findById(id);

    if (!fragment) {
      return null;
    }

    // Check if user has access to this fragment
    if (fragment.userId !== userId && !fragment.isPublic) {
      throw new Error('Access denied: Fragment is private');
    }

    return fragment;
  }

  async getUserFragments(userId: string): Promise<FragmentEntity[]> {
    return this.fragmentRepository.findByUserId(userId);
  }

  async getPublicFragments(): Promise<FragmentEntity[]> {
    return this.fragmentRepository.findPublic();
  }

  async getAvailableFragments(userId: string): Promise<FragmentEntity[]> {
    const [userFragments, publicFragments] = await Promise.all([
      this.fragmentRepository.findByUserId(userId),
      this.fragmentRepository.findPublic(),
    ]);

    // Combine and remove duplicates (user's own public fragments)
    const publicFragmentIds = new Set(publicFragments.map(f => f.id));
    const uniqueFragments = [
      ...userFragments,
      ...publicFragments.filter(f => f.userId !== userId && !publicFragmentIds.has(f.id))
    ];

    return uniqueFragments;
  }

  async searchFragments(filters: FragmentSearchFilters, userId?: string): Promise<FragmentEntity[]> {
    const { category, tags, isPublic, search } = filters;

    let fragments: FragmentEntity[] = [];

    if (search) {
      fragments = await this.fragmentRepository.searchByName(search, userId);
    } else if (category) {
      fragments = await this.fragmentRepository.findByCategory(category, userId);
    } else if (tags && tags.length > 0) {
      fragments = await this.fragmentRepository.searchByTags(tags, userId);
    } else {
      // Get all available fragments
      fragments = userId ? await this.getAvailableFragments(userId) : await this.getPublicFragments();
    }

    // Apply additional filters
    if (isPublic !== undefined) {
      fragments = fragments.filter(f => f.isPublic === isPublic);
    }

    return fragments;
  }

  async updateFragment(id: string, userId: string, data: UpdateFragmentRequest): Promise<FragmentEntity> {
    // Check ownership
    const fragment = await this.fragmentRepository.findById(id);
    if (!fragment) {
      throw new Error('Fragment not found');
    }

    if (fragment.userId !== userId) {
      throw new Error('Access denied: Cannot modify fragment owned by another user');
    }

    // Validate schema if provided
    if (data.schema) {
      this.validateFragmentSchema(data.schema);
    }

    const updateData: any = { ...data };
    if (data.schema) {
      updateData.schema = JSON.stringify(data.schema);
    }

    return this.fragmentRepository.update(id, updateData);
  }

  async deleteFragment(id: string, userId: string): Promise<FragmentEntity> {
    // Check ownership
    const fragment = await this.fragmentRepository.findById(id);
    if (!fragment) {
      throw new Error('Fragment not found');
    }

    if (fragment.userId !== userId) {
      throw new Error('Access denied: Cannot delete fragment owned by another user');
    }

    return this.fragmentRepository.delete(id);
  }

  async duplicateFragment(id: string, userId: string, newName: string): Promise<FragmentEntity> {
    // Check if original fragment exists and is accessible
    const original = await this.getFragmentById(id, userId);
    if (!original) {
      throw new Error('Fragment not found or access denied');
    }

    return this.fragmentRepository.duplicate(id, userId, newName);
  }

  async publishFragment(id: string, userId: string, isPublic: boolean): Promise<FragmentEntity> {
    // Check ownership
    const fragment = await this.fragmentRepository.findById(id);
    if (!fragment) {
      throw new Error('Fragment not found');
    }

    if (fragment.userId !== userId) {
      throw new Error('Access denied: Cannot modify fragment owned by another user');
    }

    return this.fragmentRepository.update(id, { isPublic });
  }

  async getFragmentCategories(userId?: string): Promise<string[]> {
    return this.fragmentRepository.getCategories(userId);
  }

  async getFragmentSummaries(userId?: string): Promise<FragmentSummary[]> {
    const fragments = userId
      ? await this.getAvailableFragments(userId)
      : await this.getPublicFragments();

    return fragments.map(fragment => ({
      id: fragment.id,
      name: fragment.name,
      description: fragment.description,
      category: fragment.category,
      isPublic: fragment.isPublic,
      tags: fragment.tags?.split(',').filter(tag => tag.trim()),
      createdAt: fragment.createdAt.toISOString(),
      updatedAt: fragment.updatedAt.toISOString(),
      userId: fragment.userId,
      authorName: fragment.user?.name,
    }));
  }

  private validateFragmentSchema(schema: FragmentSchema): void {
    if (!schema.id || !schema.name) {
      throw new Error('Fragment schema must have id and name');
    }

    if (!schema.sections || !Array.isArray(schema.sections)) {
      throw new Error('Fragment schema must have sections array');
    }

    if (schema.sections.length === 0) {
      throw new Error('Fragment must contain at least one section');
    }

    // Validate each section has required fields
    schema.sections.forEach((section, index) => {
      if (!section.id || !section.name) {
        throw new Error(`Section ${index} must have id and name`);
      }
    });
  }

  async getFragmentCount(userId: string): Promise<number> {
    return this.fragmentRepository.countByUserId(userId);
  }
}
