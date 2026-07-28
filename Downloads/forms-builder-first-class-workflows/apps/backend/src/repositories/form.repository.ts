import { prisma } from '../lib/prisma';
import { FormEntity, FormSubmissionEntity, FormQuery, FormSubmissionQuery, FormRevisionEntity } from '../types/form.types';
import { Prisma } from '@prisma/client';
import { logger } from '../utils/logger';
import { redisCache } from '../lib/redis-cache';

const ENTITY_CACHE_TTL = 3600; // 1 hour

export class FormRepository {
  private mapToEntity(form: any): FormEntity {
    let schema: any = { pages: [] };
    try {
      schema = typeof form.schema === 'string' ? JSON.parse(form.schema) : form.schema;
      // Ensure version awareness
      if (schema && !schema.version) {
        schema.version = '1.0.0'; // Default version for legacy forms
      }
    } catch (e) {
      logger.error(`[FormRepository] Failed to parse schema for form ${form.id}:`, e);
    }

    let draftSchema: any = null;
    if (form.draftSchema) {
      try {
        draftSchema = typeof form.draftSchema === 'string' ? JSON.parse(form.draftSchema) : form.draftSchema;
        if (draftSchema && !draftSchema.version) {
          draftSchema.version = schema?.version || '1.0.0';
        }
      } catch (e) {
        logger.error(`[FormRepository] Failed to parse draftSchema for form ${form.id}:`, e);
      }
    } else {
      draftSchema = schema;
    }

    let allowedAuthTypes = null;
    try {
      allowedAuthTypes = form.allowedAuthTypes
        ? (typeof form.allowedAuthTypes === 'string' ? JSON.parse(form.allowedAuthTypes) : form.allowedAuthTypes)
        : null;
    } catch (e) {
      logger.error(`[FormRepository] Failed to parse allowedAuthTypes for form ${form.id}:`, e);
    }

    let settings = null;
    try {
      settings = form.settings
        ? (typeof form.settings === 'string' ? JSON.parse(form.settings) : form.settings)
        : null;
    } catch (e) {
      // Ignore
    }

    return {
      ...form,
      schema,
      draftSchema,
      settings,
      allowedAuthTypes,
    };
  }

  private async invalidateCache(id?: string, slug?: string | null) {
    if (id) {
      await redisCache.delete(id, 'form');
    }
    if (slug) {
      await redisCache.delete(slug, 'form');
    }
  }

  async create(data: {
    title: string;
    slug?: string;
    description?: string;
    schema: any;
    userId: string;
    tenantId?: string;
    accessType?: string;
    allowedAuthTypes?: string[];
    enableApprovals?: boolean;
    workflowCount?: number;
  }): Promise<FormEntity> {
    // Extract settings from schema if present
    let settings = null;
    if (data.schema && data.schema.settings) {
      settings = data.schema.settings;
    }

    const form = await prisma.form.create({
      data: {
        title: data.title,
        slug: data.slug,
        description: data.description,
        schema: data.schema || {}, // Initial published schema
        draftSchema: data.schema || {}, // Initial draft schema
        settings: settings,
        userId: data.userId,
        tenantId: data.tenantId,
        accessType: data.accessType || 'guest',
        allowedAuthTypes: data.allowedAuthTypes ?? Prisma.JsonNull,
        isPublished: false, // Starts unpublished
        enableApprovals: data.enableApprovals || false,
        workflowCount: data.workflowCount || 0,
      },
    });

    return this.mapToEntity(form);
  }

  async findById(id: string): Promise<FormEntity | null> {
    const cached = await redisCache.get<FormEntity>(id, 'form');
    if (cached) {
      return cached;
    }

    const form = await prisma.form.findUnique({
      where: { id },
      include: {
        _count: {
          select: { submissions: true }
        }
      }
    });

    let result: FormEntity | null = null;
    if (form && !form.deletedAt) {
      result = {
        ...this.mapToEntity(form),
        submissionsCount: form._count.submissions
      };
      await redisCache.set(id, result, { namespace: 'form', ttl: ENTITY_CACHE_TTL });
      if (result.slug) {
        await redisCache.set(result.slug, result, { namespace: 'form', ttl: ENTITY_CACHE_TTL });
      }
    }

    return result;
  }

  async findBySlug(slug: string): Promise<FormEntity | null> {
    const cached = await redisCache.get<FormEntity>(slug, 'form');
    if (cached) {
      return cached;
    }

    const form = await prisma.form.findUnique({
      where: { slug },
      include: {
        _count: {
          select: { submissions: true }
        }
      }
    });

    let result: FormEntity | null = null;
    if (form && !form.deletedAt) {
      result = {
        ...this.mapToEntity(form),
        submissionsCount: form._count.submissions
      };
      await redisCache.set(slug, result, { namespace: 'form', ttl: ENTITY_CACHE_TTL });
      await redisCache.set(result.id, result, { namespace: 'form', ttl: ENTITY_CACHE_TTL });
    }

    return result;
  }

  async getOwnerInfo(id: string): Promise<{ userId: string, tenantId: string | null } | null> {
    const form = await prisma.form.findUnique({
      where: { id },
      select: { userId: true, tenantId: true }
    });
    return form;
  }

  async findAvailableForms(tenantId: string, isMember: boolean = false): Promise<FormEntity[]> {
    const whereClause: any = {
      tenantId,
      isPublished: true,
      deletedAt: null,
    };

    if (!isMember) {
      whereClause.accessType = 'guest';
    } else {
      whereClause.OR = [
        { accessType: 'guest' },
        { accessType: 'member' }
      ];
    }

    const forms = await prisma.form.findMany({
      where: whereClause,
      orderBy: { title: 'asc' },
      include: {
        _count: {
          select: { submissions: true }
        }
      }
    });

    return forms.map(f => ({
      ...this.mapToEntity(f),
      submissionsCount: f._count.submissions
    }));
  }

  async findByUserId(userId: string, tenantId?: string): Promise<FormEntity[]> {
    const whereClause: any = { userId, deletedAt: null };
    if (tenantId) {
      whereClause.tenantId = tenantId;
    }

    const forms = await prisma.form.findMany({
      where: whereClause,
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: {
          select: { submissions: true }
        }
      }
    });

    return forms.map(f => ({
      ...this.mapToEntity(f),
      submissionsCount: f._count.submissions
    }));
  }

  async findMany(query: FormQuery = {}): Promise<FormEntity[]> {
    const { userId, tenantId, isPublished, limit = 50, offset = 0 } = query;

    const forms = await prisma.form.findMany({
      where: {
        ...(userId && { userId }),
        ...(tenantId && { tenantId }),
        ...(isPublished !== undefined && { isPublished }),
        deletedAt: null,
      },
      orderBy: { updatedAt: 'desc' },
      take: limit,
      skip: offset,
      include: {
        _count: {
          select: { submissions: true }
        }
      }
    });

    return forms.map(f => ({
      ...this.mapToEntity(f),
      submissionsCount: f._count.submissions
    }));
  }

  async findDeletedByUserId(userId: string): Promise<FormEntity[]> {
    const forms = await prisma.form.findMany({
      where: { userId, deletedAt: { not: null } },
      orderBy: { deletedAt: 'desc' },
      include: {
        _count: {
          select: { submissions: true }
        }
      }
    });

    return forms.map(f => ({
      ...this.mapToEntity(f),
      submissionsCount: f._count.submissions
    }));
  }


  async update(id: string, data: Partial<{
    title: string;
    slug: string;
    description: string;
    schema: any; // This updates DRAFT
    settings: any;
    isPublished: boolean;
    publishedAt: Date;
    accessType: string;
    allowedAuthTypes: string[];
    enableApprovals: boolean;
    workflowCount: number;
    comment?: string; // Kept for interface compatibility but mainly used in publish
  }>, userId?: string): Promise<FormEntity | null> {
    try {
      const updateData: any = { ...data };
      logger.info(`[FormRepository] Updating form ${id} with keys: ${Object.keys(updateData).join(', ')}`);
      delete updateData.comment;
      delete updateData.schema; // Handle schema separately
      delete updateData.settings; // Handle settings separately
      delete updateData.workflowCount; // Handle manually if needed, but typically we pass it in updateData if we want to update it

      // If schema is provided, update draftSchema
      if (data.schema) {
        updateData.draftSchema = data.schema;

        // Also update workflow count if schema is updated
        if (data.workflowCount !== undefined) {
          updateData.workflowCount = data.workflowCount;
        } else {
          // This logic is in service, but repository should handle data pass-through
        }
      } else if (data.workflowCount !== undefined) {
        updateData.workflowCount = data.workflowCount;
      }

      if (data.settings) {
        updateData.settings = data.settings;
      }

      if (data.allowedAuthTypes) {
        updateData.allowedAuthTypes = data.allowedAuthTypes;
      }

      if (data.enableApprovals !== undefined) {
        updateData.enableApprovals = data.enableApprovals;
      }

      // We generally don't update isPublished directly anymore, but if passed, we respect it (e.g. unpublish)
      if (data.isPublished !== undefined) {
        updateData.isPublished = data.isPublished;
        if (data.isPublished && !data.publishedAt) {
          updateData.publishedAt = new Date();
        }
      }

      const updatedForm = await prisma.form.update({
        where: { id },
        data: updateData,
      });

      await this.invalidateCache(id, updatedForm.slug);
      return this.mapToEntity(updatedForm);
    } catch (error) {
      logger.error(`[FormRepository] Update failed:`, error);
      return null;
    }
  }

  async updateSchema(id: string, schema: any, isPublished: boolean = false): Promise<FormEntity | null> {
    try {
      const data: any = {
        draftSchema: schema,
      };

      if (isPublished) {
        data.schema = schema;
        data.isPublished = true;
        data.publishedAt = new Date();
      }

      const form = await prisma.form.update({
        where: { id },
        data,
      });

      await this.invalidateCache(id, form.slug);
      return this.mapToEntity(form);
    } catch (error) {
      logger.error(`[FormRepository] Failed to update schema for form ${id}:`, error);
      return null;
    }
  }

  async publish(id: string, userId: string, comment?: string): Promise<FormEntity | null> {
    try {
      const form = await prisma.form.findUnique({ where: { id } });
      if (!form) {
        throw new Error('Form not found');
      }

      // Fallback to existing schema if no draft exists (re-publish)
      let schemaToPublish = form.draftSchema || form.schema;

      if (!schemaToPublish) {
        throw new Error('No schema to publish');
      }

      // 1. Get current revision count to determine version
      const revisionCount = await prisma.formRevision.count({
        where: { formId: id }
      });
      const newVersion = (revisionCount + 1).toString();

      // 2. Ensure version is in the schema
      try {
        const parsed = typeof schemaToPublish === 'string' ? JSON.parse(schemaToPublish) : schemaToPublish;
        if (parsed) {
          parsed.version = newVersion;
          schemaToPublish = parsed;
        }
      } catch (e) {
        logger.warn(`[FormRepository] Failed to update version in schema during publish:`, e);
      }

      // 3. Create Revision of the NEW published state
      await prisma.formRevision.create({
        data: {
          formId: id,
          schema: schemaToPublish || {},
          createdBy: userId,
          comment: comment || `Published version ${newVersion}`
        }
      });

      // Extract settings from schemaToPublish to sync with settings column
      let settings = undefined;
      try {
        const parsedSchema = typeof schemaToPublish === 'string' ? JSON.parse(schemaToPublish) : schemaToPublish;
        if (parsedSchema && parsedSchema.settings) {
          settings = parsedSchema.settings;
        }
      } catch (e) {
        logger.warn(`[FormRepository] Failed to parse schema for settings sync:`, e);
      }

      // 2. Update Form: schema = schemaToPublish, isPublished = true
      const updatedForm = await prisma.form.update({
        where: { id },
        data: {
          schema: schemaToPublish || {},
          // Ensure draft matches published state
          draftSchema: schemaToPublish || {},
          isPublished: true,
          publishedAt: new Date(),
          settings: settings
        }
      });

      await this.invalidateCache(id, updatedForm.slug);
      return this.mapToEntity(updatedForm);
    } catch (error) {
      logger.error(`[FormRepository] Publish failed:`, error);
      throw error; // Throw error so service can handle it
    }
  }

  async findRevisions(formId: string): Promise<FormRevisionEntity[]> {
    const revisions = await prisma.formRevision.findMany({
      where: { formId },
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            email: true,
            name: true
          }
        }
      }
    });

    return revisions.map(rev => ({
      ...rev,
      schema: typeof rev.schema === 'string' ? JSON.parse(rev.schema) : rev.schema,
      createdByEmail: (rev as any).user.email,
      createdByName: (rev as any).user.name
    }));
  }

  async findRevisionById(id: string): Promise<FormRevisionEntity | null> {
    const revision = await prisma.formRevision.findUnique({
      where: { id }
    });

    if (revision) {
      return {
        ...revision,
        schema: typeof revision.schema === 'string' ? JSON.parse(revision.schema) : revision.schema
      };
    }
    return null;
  }

  async delete(id: string): Promise<boolean> {
    try {
      // Soft delete
      const updatedForm = await prisma.form.update({
        where: { id },
        data: { deletedAt: new Date() }
      });
      await this.invalidateCache(id, updatedForm.slug);
      return true;
    } catch (error) {
      logger.error(`[FormRepository] Failed to delete form ${id}:`, error);
      return false;
    }
  }

  async findDeletedById(id: string): Promise<FormEntity | null> {
    const form = await prisma.form.findFirst({
      where: { id, deletedAt: { not: null } },
    });

    if (form) {
      return this.mapToEntity(form);
    }
    return null;
  }

  async restore(id: string): Promise<boolean> {
    try {
      const updatedForm = await prisma.form.update({
        where: { id },
        data: { deletedAt: null }
      });
      await this.invalidateCache(id, updatedForm.slug);
      return true;
    } catch (error) {
      logger.error(`[FormRepository] Failed to restore form ${id}:`, error);
      return false;
    }
  }


  // Form submission methods
  async createSubmission(data: {
    formId: string;
    data: any;
    ipAddress?: string;
    userAgent?: string;
    isTest?: boolean;
    formVersionId?: string; // Track which version
    userId?: string;
    status?: string;
  }): Promise<FormSubmissionEntity> {

    // Ideally we should find the latest revision or the one active at the time
    // For now we can optionaly pass it or leave it null

    return await prisma.formSubmission.create({
      data: {
        formId: data.formId,
        data: data.data,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
        isTest: data.isTest,
        formVersionId: data.formVersionId,
        userId: data.userId,
        status: data.status || 'SUBMITTED',
      },
    });
  }

  async findSubmissionsByUserId(userId: string, query: FormSubmissionQuery = {}): Promise<{ data: FormSubmissionEntity[]; total: number }> {
    const { limit = 50, offset = 0, status, isTest, search, formId } = query;
    const whereClause: any = { userId };

    if (formId) {
      whereClause.formId = formId;
    }

    if (status && status !== 'ALL') {
      whereClause.status = status;
    }

    if (isTest !== undefined) {
      whereClause.isTest = isTest;
    }

    if (search) {
      whereClause.OR = [
        { id: { contains: search, mode: 'insensitive' } },
        { form: { title: { contains: search, mode: 'insensitive' } } },
        { guestEmail: { contains: search, mode: 'insensitive' } }
      ];
    }

    const [submissions, total] = await Promise.all([
      prisma.formSubmission.findMany({
        where: whereClause,
        orderBy: { submittedAt: 'desc' },
        take: limit,
        skip: offset,
        include: {
          form: {
            select: {
              title: true,
              id: true
            }
          },
          approvals: {
            orderBy: {
              createdAt: 'asc'
            }
          }
        }
      }),
      prisma.formSubmission.count({ where: whereClause })
    ]);

    return {
      data: submissions.map(submission => ({
        ...submission,
        data: typeof submission.data === 'string' ? JSON.parse(submission.data) : submission.data,
        formTitle: (submission as any).form?.title,
        approvals: submission.approvals
      })),
      total
    };
  }

  async findAllSubmissions(query: FormSubmissionQuery = {}, tenantId?: string): Promise<{ data: FormSubmissionEntity[]; total: number }> {
    const { limit = 50, offset = 0, status, isTest, search, formId } = query;
    const whereClause: any = {};

    if (tenantId) {
      whereClause.form = {
        tenantId
      };
    }

    if (formId) {
      whereClause.formId = formId;
    }

    if (status && status !== 'ALL') {
      whereClause.status = status;
    }

    if (isTest !== undefined) {
      whereClause.isTest = isTest;
    }

    if (search) {
      whereClause.OR = [
        { id: { contains: search, mode: 'insensitive' } },
        { form: { title: { contains: search, mode: 'insensitive' } } },
        { guestEmail: { contains: search, mode: 'insensitive' } }
      ];
    }

    const [submissions, total] = await Promise.all([
      prisma.formSubmission.findMany({
        where: whereClause,
        orderBy: { submittedAt: 'desc' },
        take: limit,
        skip: offset,
        include: {
          form: {
            select: {
              title: true,
              id: true,
              tenantId: true
            }
          },
          approvals: {
            orderBy: {
              createdAt: 'asc'
            }
          }
        }
      }),
      prisma.formSubmission.count({ where: whereClause })
    ]);

    return {
      data: submissions.map(submission => ({
        ...submission,
        data: typeof submission.data === 'string' ? JSON.parse(submission.data) : submission.data,
        formTitle: (submission as any).form?.title,
        approvals: submission.approvals
      })),
      total
    };
  }

  async findSubmissionById(id: string): Promise<FormSubmissionEntity | null> {
    const submission = await prisma.formSubmission.findUnique({
      where: { id },
      include: {
        approvals: {
          orderBy: {
            createdAt: 'asc'
          }
        },
        workflowExecutions: {
          orderBy: {
            startedAt: 'desc'
          }
        }
      }
    });

    if (submission) {
      return {
        ...submission,
        data: typeof submission.data === 'string' ? JSON.parse(submission.data) : submission.data, // Deserialize JSON string back to object
      };
    }

    return null;
  }

  async findSubmissionsByFormId(formId: string, query: FormSubmissionQuery = {}): Promise<{ data: FormSubmissionEntity[]; total: number }> {
    const { limit = 50, offset = 0, status, isTest, search } = query;
    const whereClause: any = { formId };

    if (status && status !== 'ALL') {
      whereClause.status = status;
    }

    if (isTest !== undefined) {
      whereClause.isTest = isTest;
    }

    if (search) {
      whereClause.OR = [
        { id: { contains: search, mode: 'insensitive' } },
        { guestEmail: { contains: search, mode: 'insensitive' } }
      ];
    }

    const [submissions, total] = await Promise.all([
      prisma.formSubmission.findMany({
        where: whereClause,
        orderBy: { submittedAt: 'desc' },
        take: limit,
        skip: offset,
        include: {
          approvals: {
            orderBy: { createdAt: 'asc' }
          }
        }
      }),
      prisma.formSubmission.count({ where: whereClause })
    ]);

    return {
      data: submissions.map(submission => ({
        ...submission,
        data: typeof submission.data === 'string' ? JSON.parse(submission.data) : submission.data, // Deserialize JSON string back to object
        approvals: submission.approvals
      })),
      total
    };
  }

  async updateSubmissionStatus(id: string, status: string): Promise<FormSubmissionEntity | null> {
    try {
      const submission = await prisma.formSubmission.update({
        where: { id },
        data: { status },
      });
      return {
        ...submission,
        data: typeof submission.data === 'string' ? JSON.parse(submission.data) : submission.data,
      };
    } catch (error) {
      return null;
    }
  }

  async updateSubmissionData(id: string, dataPatch: Record<string, any>): Promise<FormSubmissionEntity | null> {
    try {
      const existing = await prisma.formSubmission.findUnique({ where: { id } });
      if (!existing) return null;
      const existingData = typeof existing.data === 'string' ? JSON.parse(existing.data) : existing.data;
      const mergedData = { ...(existingData || {}), ...dataPatch };

      const submission = await prisma.formSubmission.update({
        where: { id },
        data: { data: mergedData },
      });
      return {
        ...submission,
        data: typeof submission.data === 'string' ? JSON.parse(submission.data) : submission.data,
      };
    } catch (error) {
      return null;
    }
  }

  async countSubmissions(formId: string): Promise<number> {
    return await prisma.formSubmission.count({
      where: { formId },
    });
  }

  async deleteSubmission(id: string): Promise<boolean> {
    try {
      await prisma.formSubmission.delete({
        where: { id },
      });
      return true;
    } catch (error) {
      logger.error(`[FormRepository] Failed to delete submission ${id}:`, error);
      return false;
    }
  }

  async findDraft(formId: string, userId: string): Promise<FormSubmissionEntity | null> {
    const draft = await prisma.formSubmission.findFirst({
      where: {
        formId,
        userId,
        status: 'DRAFT'
      },
      orderBy: { submittedAt: 'desc' }
    });

    if (draft) {
      return {
        ...draft,
        data: typeof draft.data === 'string' ? JSON.parse(draft.data) : draft.data
      };
    }
    return null;
  }

  async findDraftByToken(token: string): Promise<FormSubmissionEntity | null> {
    const draft = await prisma.formSubmission.findUnique({
      where: { magicLinkToken: token },
    });

    if (draft && draft.status === 'DRAFT') {
      // Check expiration if tokenExpires is set
      if (draft.tokenExpires && draft.tokenExpires < new Date()) {
        return null; // Token expired
      }
      return {
        ...draft,
        data: typeof draft.data === 'string' ? JSON.parse(draft.data) : draft.data
      };
    }
    return null;
  }

  async saveDraft(data: {
    formId: string;
    data: any;
    userId?: string;
    submissionId?: string;
    formVersionId?: string;
    magicLinkToken?: string;
    guestEmail?: string;
    tokenExpires?: Date;
  }): Promise<FormSubmissionEntity> {
    const submissionData: any = {
      formId: data.formId,
      data: data.data,
      status: 'DRAFT',
      formVersionId: data.formVersionId
    };

    if (data.userId) {
      submissionData.userId = data.userId;
    }

    if (data.magicLinkToken) {
      submissionData.magicLinkToken = data.magicLinkToken;
    }

    if (data.guestEmail) {
      submissionData.guestEmail = data.guestEmail;
    }

    if (data.tokenExpires) {
      submissionData.tokenExpires = data.tokenExpires;
    }

    if (data.submissionId) {
      const updated = await prisma.formSubmission.update({
        where: { id: data.submissionId },
        data: submissionData
      });
      return { ...updated, data: typeof updated.data === 'string' ? JSON.parse(updated.data) : updated.data };
    } else {
      // Try to find existing draft first to avoid duplicates if not provided
      if (data.userId) {
        const existing = await this.findDraft(data.formId, data.userId);
        if (existing) {
          const updated = await prisma.formSubmission.update({
            where: { id: existing.id },
            data: submissionData
          });
          return { ...updated, data: typeof updated.data === 'string' ? JSON.parse(updated.data) : updated.data };
        }
      } else if (data.magicLinkToken) {
        // If we have a token, try to find by token? Or maybe not, usually submissionId should be sufficient for updates.
        // But if we are saving for the first time with a token (unlikely, usually we create then update), 
        // let's just create.
      }

      const created = await prisma.formSubmission.create({
        data: submissionData
      });
      return { ...created, data: typeof created.data === 'string' ? JSON.parse(created.data) : created.data };
    }
  }

  /** Analogous to findDraftByToken, but for a submission an approver sent back for
   * revision (status NEEDS_REVISION) rather than one still being filled out (DRAFT). */
  async findRevisionByToken(token: string): Promise<FormSubmissionEntity | null> {
    const submission = await prisma.formSubmission.findUnique({ where: { magicLinkToken: token } });

    if (submission && submission.status === 'NEEDS_REVISION') {
      if (submission.tokenExpires && submission.tokenExpires < new Date()) {
        return null;
      }
      return {
        ...submission,
        data: typeof submission.data === 'string' ? JSON.parse(submission.data) : submission.data
      };
    }
    return null;
  }

  async setRevisionToken(submissionId: string, magicLinkToken: string, tokenExpires: Date): Promise<void> {
    await prisma.formSubmission.update({
      where: { id: submissionId },
      data: { magicLinkToken, tokenExpires }
    });
  }

  /** Applies the submitter's edits and clears the single-use revision token. Status is
   * set back to PENDING_APPROVAL by the caller once the workflow rewind is dispatched. */
  async applyRevision(submissionId: string, data: any): Promise<FormSubmissionEntity> {
    const updated = await prisma.formSubmission.update({
      where: { id: submissionId },
      data: {
        data,
        status: 'PENDING_APPROVAL',
        magicLinkToken: null,
        tokenExpires: null
      }
    });
    return { ...updated, data: typeof updated.data === 'string' ? JSON.parse(updated.data) : updated.data };
  }
}

export const formRepository = new FormRepository();
