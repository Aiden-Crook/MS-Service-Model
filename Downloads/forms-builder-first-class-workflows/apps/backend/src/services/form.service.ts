import * as crypto from 'crypto';
import { prisma } from '../lib/prisma';
import { emailService } from './email.service';
import { AppError } from '../utils/AppError';
import { formRepository } from '../repositories/form.repository';
import { assignmentRepository } from '../repositories/assignment.repository';
import { approvalRepository } from '../repositories/approval.repository';
import { workflowService } from './workflow.service';
import { formValidationService } from './form-validation.service';
import { DocumentService } from './document.service';
import {
  FormEntity,
  FormSubmissionEntity,
  CreateFormRequest,
  UpdateFormRequest,
  SubmitFormRequest,
  PublishFormRequest,
  FormQuery,
  FormSubmissionQuery
} from '../types/form.types';
import { logger } from '../utils/logger';

export class FormService {
  private documentService: DocumentService;

  constructor() {
    this.documentService = new DocumentService();
  }

  private getWorkflowCount(schema: any): number {
    if (!schema) return 0;
    try {
      const parsed = typeof schema === 'string' ? JSON.parse(schema) : schema;
      return Array.isArray(parsed.workflows) ? parsed.workflows.length : 0;
    } catch (e) {
      return 0;
    }
  }

  async createForm(userId: string, request: CreateFormRequest, tenantId?: string): Promise<FormEntity> {
    try {
      // Check Organization Limits
      let organizationId: string | null = null;

      if (tenantId) {
        const tenant = await prisma.tenant.findUnique({
          where: { id: tenantId },
          select: { organizationId: true }
        });
        if (tenant) organizationId = tenant.organizationId;
      } else {
        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: { organizationId: true }
        });
        if (user) organizationId = user.organizationId;
      }

      const newWorkflowCount = this.getWorkflowCount(request.schema);

      if (organizationId) {
        const organization = await prisma.organization.findUnique({
          where: { id: organizationId },
          select: { maxForms: true, maxWorkflows: true }
        });

        if (organization) {
          if (organization.maxForms !== null) {
            // Count forms in this organization (across all tenants)
            const currentFormCount = await prisma.form.count({
              where: {
                tenant: {
                  organizationId: organizationId
                },
                deletedAt: null
              }
            });

            if (currentFormCount >= organization.maxForms) {
              throw new AppError(`Organization limit reached: Maximum number of forms (${organization.maxForms}) exceeded.`, 403);
            }
          }

          if (newWorkflowCount > 0 && organization.maxWorkflows !== null) {
            const aggregate = await prisma.form.aggregate({
              where: {
                tenant: { organizationId: organizationId },
                deletedAt: null
              },
              _sum: { workflowCount: true }
            });
            const currentTotalWorkflows = aggregate._sum.workflowCount || 0;

            if (currentTotalWorkflows + newWorkflowCount > organization.maxWorkflows) {
              throw new AppError(`Organization limit reached: Maximum number of workflows (${organization.maxWorkflows}) exceeded.`, 403);
            }
          }
        }
      }

      // Validate the form schema structure (basic validation)
      formValidationService.validateFormSchema(request.schema);

      // Auto-enable multi-page settings if applicable
      if (request.schema?.pages?.length > 1) {
        request.schema.settings = {
          ...request.schema.settings,
          multiPage: true,
          layout: 'stepper'
        };
      }

      const form = await formRepository.create({
        title: request.title,
        slug: request.slug,
        description: request.description,
        schema: request.schema,
        userId,
        tenantId,
        accessType: request.accessType,
        allowedAuthTypes: request.allowedAuthTypes,
        enableApprovals: request.enableApprovals,
        workflowCount: newWorkflowCount
      });

      logger.info(`Form created: ${form.id} by user: ${userId}`);
      return form;
    } catch (error) {
      logger.error('Failed to create form:', error);
      throw error;
    }
  }

  async getForm(id: string, versionId?: string): Promise<FormEntity | null> {
    try {
      const form = await formRepository.findById(id);

      if (form && versionId) {
        const revision = await formRepository.findRevisionById(versionId);
        if (revision && revision.formId === id) {
          return {
            ...form,
            schema: revision.schema,
          };
        }
        return null;
      }

      return form;
    } catch (error) {
      logger.error(`Failed to get form ${id}:`, error);
      return null;
    }
  }

  async getPublicForm(idOrSlug: string, versionId?: string, password?: string, user?: any): Promise<FormEntity | null> {
    try {
      let form = await formRepository.findById(idOrSlug);

      if (!form) {
        form = await formRepository.findBySlug(idOrSlug);
      }

      if (!form) return null;

      const id = form.id;

      // Default behavior: Get live published form
      if (!form.isPublished && !versionId) {
        return null;
      }

      // Resolve settings from the current live form state (Published Schema or DB Column)
      // We prioritize the settings column (if present) as it reflects the most recent "Save Settings" action
      const liveSettings = form.settings || (form.schema as any)?.settings;

      // Ensure schema has settings for frontend consistency
      if (form.schema && typeof form.schema === 'object') {
        // If schema is missing settings or we have newer settings in DB, use liveSettings
        if (liveSettings) {
          (form.schema as any).settings = liveSettings;
        }
      }

      // If version requested
      if (versionId) {
        // Check if public version selection is allowed using LIVE settings
        if (!liveSettings?.versioning?.publicVersionSelection) {
          return null;
        }

        const revision = await formRepository.findRevisionById(versionId);

        // Verify revision exists and belongs to the form
        if (revision && revision.formId === id) {
          // Use the revision schema
          form.schema = revision.schema;
          // We treat it as published for viewing purposes if the version is valid
          form.isPublished = true;
        } else {
          return null;
        }
      }

      // --- Access Control Checks ---
      // We enforce access control based on the CURRENT LIVE settings
      await this.validateAccess(form, liveSettings, password, user);

      // --- Security: Sanitize Output ---
      // Do NOT return the password or sensitive access control settings to the client
      if (form.settings) {
        const sanitizedSettings = { ...form.settings };
        if (sanitizedSettings.accessControl) {
          // Remove password
          delete sanitizedSettings.accessControl.password;
          // Remove allowed emails (privacy)
          delete sanitizedSettings.accessControl.allowedEmails;
        }
        form.settings = sanitizedSettings;
      }

      // Also sanitize schema settings if they exist
      if (form.schema && (form.schema as any).settings) {
        const schemaSettings = { ...(form.schema as any).settings };
        if (schemaSettings.accessControl) {
          delete schemaSettings.accessControl.password;
          delete schemaSettings.accessControl.allowedEmails;
        }
        (form.schema as any).settings = schemaSettings;
      }

      return form;
    } catch (error) {
      if (error instanceof AppError) throw error;
      logger.error(`Failed to get public form ${idOrSlug} (version: ${versionId}):`, error);
      return null;
    }
  }

  private async validateAccess(form: FormEntity, settings: any, password?: string, user?: any) {
    // 1. Check Submission Deadline
    if (settings?.accessControl?.submissionDeadline) {
      const deadline = new Date(settings.accessControl.submissionDeadline);
      // Check if deadline is valid and in the past
      if (!isNaN(deadline.getTime()) && deadline < new Date()) {
        logger.info(`Form ${form.id} access denied: Submission deadline passed (${deadline.toISOString()})`);
        throw new AppError('Submission deadline has passed', 410); // 410 Gone
      }
    }

    // 2. Check Max Submissions
    if (settings?.accessControl?.maxSubmissions) {
      const count = await formRepository.countSubmissions(form.id);
      if (count >= settings.accessControl.maxSubmissions) {
        logger.info(`Form ${form.id} access denied: Max submissions reached (${count}/${settings.accessControl.maxSubmissions})`);
        throw new AppError('This form has reached its maximum number of submissions.', 429);
      }
    }

    // 3. Check Password Protection
    if (settings?.accessControl?.password && settings.accessControl.password.trim() !== '') {
      if (password !== settings.accessControl.password) {
        logger.info(`Form ${form.id} access denied: Password required or invalid`);
        throw new AppError('Password required to access this form', 403);
      }
    }

    // 4. Check Auth Level
    // If level is 'private', 'members', 'authenticated', public access is denied.
    // 'public' is the default if undefined.
    const accessLevel = settings?.accessControl?.level || 'public';

    if (accessLevel !== 'public') {
      if (!user) {
        logger.info(`Form ${form.id} access denied: Access level is ${accessLevel} (requires authentication)`);
        throw new AppError('Authentication required', 401);
      }

      // Check allowed emails if configured
      if (settings?.accessControl?.allowedEmails && settings.accessControl.allowedEmails.length > 0) {
        const userEmail = user.email;
        const allowedEmails = settings.accessControl.allowedEmails;

        const isAllowed = allowedEmails.some((allowed: string) => {
          if (allowed.includes('*')) {
            let pattern;
            if (allowed.startsWith('*.')) {
              // Special handling for domain wildcards to match both @domain.com and .domain.com (subdomains)
              // *.example.com -> matches user@example.com AND user@sub.example.com
              const domain = allowed.substring(2);
              const escapedDomain = domain.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
              pattern = `.*[@.]${escapedDomain}`;
            } else {
              // Standard wildcard handling
              // We want * to become .* and everything else to be escaped
              const parts = allowed.split('*');
              const escapedParts = parts.map(part => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'));
              pattern = escapedParts.join('.*');
            }

            const regex = new RegExp(`^${pattern}$`, 'i'); // Case insensitive
            return regex.test(userEmail);
          }
          return allowed.toLowerCase() === userEmail.toLowerCase();
        });

        if (!isAllowed) {
          logger.info(`Form ${form.id} access denied: Email ${userEmail} not in allowed list`);
          throw new AppError('Access denied: Your email is not authorized to view this form', 403);
        }
      }
    }
  }

  async getUserForms(userId: string, tenantId?: string): Promise<FormEntity[]> {
    try {
      return await formRepository.findByUserId(userId, tenantId);
    } catch (error) {
      logger.error(`Failed to get forms for user ${userId}:`, error);
      return [];
    }
  }

  async getAllForms(): Promise<FormEntity[]> {
    try {
      return await formRepository.findMany({ limit: 1000 });
    } catch (error) {
      logger.error('Failed to get all forms:', error);
      return [];
    }
  }

  async getFormsByTenant(tenantId: string): Promise<FormEntity[]> {
    try {
      return await formRepository.findMany({ tenantId, limit: 1000 });
    } catch (error) {
      logger.error(`Failed to get forms for tenant ${tenantId}:`, error);
      return [];
    }
  }

  async getAvailableForms(tenantId: string, isMember: boolean = false): Promise<FormEntity[]> {
    try {
      return await formRepository.findAvailableForms(tenantId, isMember);
    } catch (error) {
      logger.error(`Failed to get available forms for tenant ${tenantId}:`, error);
      return [];
    }
  }

  async updateForm(id: string, userId: string, request: UpdateFormRequest): Promise<FormEntity | null> {
    try {
      logger.info(`[FormService] Updating form ${id} by user ${userId}`);
      // Verify ownership
      const existingForm = await formRepository.getOwnerInfo(id);
      if (!existingForm || existingForm.userId !== userId) {
        logger.warn(`[FormService] Access denied or form not found for update: ${id}`);
        return null;
      }

      let workflowCountUpdate: number | undefined;

      // Validate schema if provided
      if (request.schema) {
        formValidationService.validateFormSchema(request.schema);

        // Auto-enable multi-page settings if applicable
        if (request.schema.pages?.length > 1) {
          request.schema.settings = {
            ...request.schema.settings,
            multiPage: true,
            layout: 'stepper'
          };
        }

        // Check Workflow Limits on Update
        const newWorkflowCount = this.getWorkflowCount(request.schema);
        workflowCountUpdate = newWorkflowCount;

        // We need to check limits if the count increases
        // Ideally we should always check against max limit
        const formOwner = await prisma.form.findUnique({
          where: { id },
          select: {
            workflowCount: true,
            tenant: { select: { organizationId: true } },
            user: { select: { organizationId: true } }
          }
        });

        if (formOwner) {
          const orgId = formOwner.tenant?.organizationId || formOwner.user?.organizationId;
          if (orgId) {
            const organization = await prisma.organization.findUnique({
              where: { id: orgId },
              select: { maxWorkflows: true }
            });

            if (organization && organization.maxWorkflows !== null) {
              const currentWorkflowCount = formOwner.workflowCount;
              const diff = newWorkflowCount - currentWorkflowCount;

              if (diff > 0) {
                // Calculate total workflows in org
                const aggregate = await prisma.form.aggregate({
                  where: {
                    tenant: { organizationId: orgId },
                    deletedAt: null
                  },
                  _sum: { workflowCount: true }
                });
                const total = aggregate._sum.workflowCount || 0;

                if (total + diff > organization.maxWorkflows) {
                  throw new AppError(`Organization limit reached: Maximum number of workflows (${organization.maxWorkflows}) exceeded.`, 403);
                }
              }
            }
          }
        }
      }

      // Sync settings from schema to request.settings if not explicitly provided
      // This ensures the "settings" column is updated when we save the schema
      if (request.schema && request.schema.settings && !request.settings) {
        request.settings = request.schema.settings;
        logger.info(`[FormService] Synced settings from schema to settings column for form ${id}`);
      }

      const updatedForm = await formRepository.update(id, {
        ...request,
        workflowCount: workflowCountUpdate
      }, userId);
      if (updatedForm) {
        logger.info(`Form updated: ${id} by user: ${userId}`);
      }
      return updatedForm;
    } catch (error) {
      if (error instanceof AppError) throw error;
      logger.error(`Failed to update form ${id}:`, error);
      return null;
    }
  }

  async publishForm(id: string, userId: string, request: PublishFormRequest): Promise<FormEntity | null> {
    try {
      // Verify ownership
      const existingForm = await formRepository.findById(id);
      if (!existingForm || existingForm.userId !== userId) {
        return null;
      }

      // Auto-enable multi-page settings if needed before publishing
      const schemaToPublish = existingForm.draftSchema || existingForm.schema;
      if (schemaToPublish && schemaToPublish.pages && Array.isArray(schemaToPublish.pages) && schemaToPublish.pages.length > 1) {
        const settings = schemaToPublish.settings || {};
        // Check if we need to enforce multi-page settings
        if (!settings.multiPage || settings.layout !== 'stepper') {
          const updatedSchema = {
            ...schemaToPublish,
            settings: {
              ...settings,
              multiPage: true,
              layout: 'stepper'
            }
          };

          // Update the draft first so the published version picks it up
          await formRepository.update(id, { schema: updatedSchema }, userId);
        }
      }

      const publishedForm = await formRepository.publish(id, userId, request.comment);
      if (publishedForm) {
        logger.info(`Form published: ${id} by user: ${userId}`);
      }
      return publishedForm;
    } catch (error) {
      logger.error(`Failed to publish form ${id}:`, error);
      throw error; // Re-throw to controller
    }
  }

  async getFormRevisions(formId: string, userId: string) {
    // Verify ownership
    const form = await formRepository.getOwnerInfo(formId);
    if (!form || form.userId !== userId) {
      return [];
    }
    return await formRepository.findRevisions(formId);
  }

  async restoreFormRevision(formId: string, revisionId: string, userId: string) {
    // Verify ownership
    const form = await formRepository.getOwnerInfo(formId);
    if (!form || form.userId !== userId) {
      return null;
    }

    const revision = await formRepository.findRevisionById(revisionId);
    if (!revision || revision.formId !== formId) {
      return null;
    }

    // Extract settings from revision schema to ensure they are synced
    let settings = undefined;
    try {
      // revision.schema is already parsed as an object by the repository
      if (revision.schema && (revision.schema as any).settings) {
        settings = (revision.schema as any).settings;
      }
    } catch (e) {
      logger.warn(`[FormService] Failed to extract settings from revision schema during restore:`, e);
    }

    // Update form with revision schema AND settings
    // We pass a comment indicating rollback
    const comment = `Rolled back to revision from ${revision.createdAt.toISOString()}`;
    await this.updateForm(formId, userId, {
      schema: revision.schema,
      settings: settings,
      comment
    });

    // formRepository.update() above only ever writes to draftSchema (by design - it's the
    // same path every builder save goes through). A "restore" needs to actually take effect
    // on the live form immediately, not silently sit in the draft until someone remembers to
    // hit Publish separately - so promote it the same way a normal publish does, which also
    // records this rollback as its own new revision for audit history.
    return await formRepository.publish(formId, userId, comment);
  }

  async deleteForm(id: string, userId: string): Promise<boolean> {
    try {
      // Verify ownership
      const existingForm = await formRepository.getOwnerInfo(id);
      if (!existingForm) {
        logger.warn(`Delete form failed: Form ${id} not found`);
        return false;
      }
      if (existingForm.userId !== userId) {
        logger.warn(`Delete form failed: User ${userId} does not own form ${id} (owner: ${existingForm.userId})`);
        return false;
      }

      const deleted = await formRepository.delete(id);
      if (deleted) {
        logger.info(`Form deleted: ${id} by user: ${userId}`);
      }
      return deleted;
    } catch (error) {
      logger.error(`Failed to delete form ${id}:`, error);
      return false;
    }
  }

  async getDeletedForm(id: string): Promise<FormEntity | null> {
    try {
      return await formRepository.findDeletedById(id);
    } catch (error) {
      logger.error(`Failed to get deleted form ${id}:`, error);
      return null;
    }
  }

  async restoreForm(id: string, userId: string): Promise<boolean> {
    try {
      // Verify ownership of the deleted form
      const deletedForm = await formRepository.findDeletedById(id);

      if (!deletedForm) {
        logger.warn(`Restore form failed: Deleted form ${id} not found`);
        return false;
      }

      if (deletedForm.userId !== userId) {
        logger.warn(`Restore form failed: User ${userId} does not own form ${id}`);
        return false;
      }

      // Check Organization Limits before restoring
      // We need to fetch the organization ID first
      const formOwner = await prisma.form.findFirst({
        where: { id }, // Even if soft deleted, we can find it via prisma directly or use deletedForm which is already fetched but mapped
        select: {
          tenant: { select: { organizationId: true } },
          user: { select: { organizationId: true } },
          workflowCount: true
        }
      });

      // deletedForm is mapped, so it has properties but we need relations for org check if not present
      // The repository `findDeletedById` returns `FormEntity` which maps basic fields.
      // Let's use `formOwner` logic similar to updateForm

      if (formOwner) {
        const orgId = formOwner.tenant?.organizationId || formOwner.user?.organizationId;
        if (orgId) {
          const organization = await prisma.organization.findUnique({
            where: { id: orgId },
            select: { maxForms: true, maxWorkflows: true }
          });

          if (organization) {
            // 1. Check Form Limit
            if (organization.maxForms !== null) {
              const currentFormCount = await prisma.form.count({
                where: {
                  tenant: { organizationId: orgId },
                  deletedAt: null
                }
              });

              if (currentFormCount >= organization.maxForms) {
                throw new AppError(`Organization limit reached: Maximum number of forms (${organization.maxForms}) exceeded. Cannot restore form.`, 403);
              }
            }

            // 2. Check Workflow Limit
            if (organization.maxWorkflows !== null && formOwner.workflowCount > 0) {
              const aggregate = await prisma.form.aggregate({
                where: {
                  tenant: { organizationId: orgId },
                  deletedAt: null
                },
                _sum: { workflowCount: true }
              });
              const currentTotalWorkflows = aggregate._sum.workflowCount || 0;

              if (currentTotalWorkflows + formOwner.workflowCount > organization.maxWorkflows) {
                throw new AppError(`Organization limit reached: Maximum number of workflows (${organization.maxWorkflows}) exceeded. Cannot restore form.`, 403);
              }
            }
          }
        }
      }

      const restored = await formRepository.restore(id);
      if (restored) {
        logger.info(`Form restored: ${id} by user: ${userId}`);
      }
      return restored;
    } catch (error) {
      logger.error(`Failed to restore form ${id}:`, error);
      if (error instanceof AppError) throw error;
      return false;
    }
  }

  async getDeletedForms(userId: string): Promise<FormEntity[]> {
    try {
      return await formRepository.findDeletedByUserId(userId);
    } catch (error) {
      logger.error(`Failed to get deleted forms for user ${userId}:`, error);
      return [];
    }
  }


  async saveDraft(formId: string, data: any, userId?: string, submissionId?: string, formVersionId?: string, guestEmail?: string): Promise<FormSubmissionEntity> {
    try {
      let magicLinkToken: string | undefined;
      let tokenExpires: Date | undefined;

      if (!userId && guestEmail) {
        // Generate magic link token
        magicLinkToken = crypto.randomBytes(32).toString('hex');
        tokenExpires = new Date();
        tokenExpires.setDate(tokenExpires.getDate() + 30); // Expires in 30 days
      }

      const draft = await formRepository.saveDraft({
        formId,
        data,
        userId,
        submissionId,
        formVersionId,
        magicLinkToken,
        guestEmail,
        tokenExpires
      });

      if (magicLinkToken && guestEmail) {
        // Send email
        const form = await formRepository.findById(formId);
        const formTitle = form?.title || 'Untitled Form';
        const magicLink = `${process.env.FRONTEND_URL || 'http://192.168.68.100:3000'}/forms/${formId}?token=${magicLinkToken}`;

        const { emailService } = require('./email.service');
        await emailService.sendMagicLink(guestEmail, formTitle, magicLink);
      }

      logger.info(`Draft saved: ${draft.id} for form: ${formId} user: ${userId || guestEmail}`);
      return draft;
    } catch (error) {
      logger.error(`Failed to save draft for form ${formId}:`, error);
      throw error;
    }
  }

  async getDraft(formId: string, userId: string): Promise<FormSubmissionEntity | null> {
    try {
      return await formRepository.findDraft(formId, userId);
    } catch (error) {
      logger.error(`Failed to get draft for form ${formId} user ${userId}:`, error);
      return null;
    }
  }

  async getDraftByToken(token: string): Promise<FormSubmissionEntity | null> {
    try {
      return await formRepository.findDraftByToken(token);
    } catch (error) {
      logger.error(`Failed to get draft by token:`, error);
      return null;
    }
  }

  /** Called once a submission has been flipped to NEEDS_REVISION. Generates a single-use
   * link back into the (already-submitted) form data and emails it if we have an address
   * on file; the link is returned either way so the admin approvals UI can show/copy it. */
  async returnSubmissionForRevision(submissionId: string, guestEmail?: string | null): Promise<string> {
    const magicLinkToken = crypto.randomBytes(32).toString('hex');
    const tokenExpires = new Date();
    tokenExpires.setDate(tokenExpires.getDate() + 30);

    await formRepository.setRevisionToken(submissionId, magicLinkToken, tokenExpires);

    const submission = await formRepository.findSubmissionById(submissionId);
    const form = submission ? await formRepository.findById(submission.formId) : null;
    const link = `${process.env.FRONTEND_URL || 'http://192.168.68.100:3000'}/forms/${submission?.formId}?reviseToken=${magicLinkToken}`;

    if (guestEmail) {
      try {
        const { emailService } = require('./email.service');
        await emailService.sendMagicLink(guestEmail, form?.title || 'Untitled Form', link);
      } catch (error) {
        logger.error(`Failed to email revision link for submission ${submissionId}:`, error);
      }
    }

    return link;
  }

  async getRevisionByToken(token: string): Promise<FormSubmissionEntity | null> {
    try {
      return await formRepository.findRevisionByToken(token);
    } catch (error) {
      logger.error('Failed to get revision by token:', error);
      return null;
    }
  }

  async submitRevision(token: string, data: any): Promise<FormSubmissionEntity> {
    const submission = await formRepository.findRevisionByToken(token);
    if (!submission) {
      throw new Error('Invalid or expired revision link');
    }

    const updated = await formRepository.applyRevision(submission.id, data);

    // Find the step that sent this submission back, and re-fire it with the revised data.
    const returningApproval = await prisma.approval.findFirst({
      where: { submissionId: submission.id, status: 'RETURNED' },
      orderBy: { reviewedAt: 'desc' }
    });

    if (returningApproval) {
      await workflowService.rewindWorkflow(submission.id, returningApproval.stepId)
        .catch(err => logger.error(`Failed to rewind workflow after resubmission for ${submission.id}:`, err));
    }

    return updated;
  }

  async submitForm(
    formId: string,
    request: SubmitFormRequest,
    ipAddress?: string,
    userAgent?: string,
    isTestMode: boolean = false,
    userId?: string,
    password?: string,
    user?: any
  ): Promise<FormSubmissionEntity> {
    try {
      // Verify form exists and is published
      const form = await formRepository.findById(formId);
      if (!form || (!form.isPublished && !isTestMode)) {
        throw new Error('Form not found or not published');
      }

      // Strict Versioning Check
      const settings = form.settings as any;
      if (settings?.versioning?.strictVersioning && !isTestMode) {
        if (!request.formVersionId) {
          throw new Error('Form version is required for this form (Strict Versioning enabled)');
        }

        // Verify the version exists and belongs to form
        const revision = await formRepository.findRevisionById(request.formVersionId);
        if (!revision || revision.formId !== formId) {
          throw new Error('Invalid form version');
        }
      }

      // --- Access Control Checks (Security Hardening) ---
      if (!isTestMode) {
        const liveSettings = form.settings || (form.schema as any)?.settings;
        await this.validateAccess(form, liveSettings, password, user);
      }

      // Determine schema for validation
      let schemaToValidate = form.schema;
      if (request.formVersionId) {
        const revision = await formRepository.findRevisionById(request.formVersionId);
        if (revision && revision.formId === formId) {
          schemaToValidate = revision.schema;
        }
      }

      // Validate submission data against schema
      if (schemaToValidate) {
        formValidationService.validateSubmissionData(schemaToValidate, request.data);
      }

      /*
      // Check Organization Limits for Submissions
      const submissionTenant = await prisma.form.findUnique({
          where: { id: formId },
          select: { tenant: { select: { organizationId: true } }, userId: true }
      });
      
      let submissionOrgId: string | null = null;
      if (submissionTenant?.tenant?.organizationId) {
          submissionOrgId = submissionTenant.tenant.organizationId;
      } else if (submissionTenant?.userId) {
           // Fallback to owner's org if not in a tenant
           const owner = await prisma.user.findUnique({
               where: { id: submissionTenant.userId },
               select: { organizationId: true }
           });
           if (owner) submissionOrgId = owner.organizationId;
      }

      if (submissionOrgId) {
          const organization = await prisma.organization.findUnique({
              where: { id: submissionOrgId },
              select: { maxSubmissions: true }
          });

          if (organization && organization.maxSubmissions !== null) {
              const currentSubmissionCount = await prisma.formSubmission.count({
                  where: {
                      form: {
                          tenant: {
                              organizationId: submissionOrgId
                          }
                      }
                  }
              });

              if (currentSubmissionCount >= organization.maxSubmissions) {
                  throw new AppError(`Organization limit reached: Maximum number of submissions (${organization.maxSubmissions}) exceeded.`, 429);
              }
          }
      }
      */

      // Determine initial status based on form settings
      let status = 'SUBMITTED';
      let enableApprovals = form.enableApprovals;

      // In test mode, we should check the draft settings as the user might have enabled approvals
      // in the builder but not published yet.
      if (isTestMode && form.draftSchema) {
        try {
          const draft = typeof form.draftSchema === 'string' ? JSON.parse(form.draftSchema) : form.draftSchema;
          if (draft.settings?.enableApprovals !== undefined) {
            enableApprovals = draft.settings.enableApprovals;
          }
        } catch (e) {
          // Ignore parsing error
        }
      }

      if (enableApprovals) {
        status = 'PENDING_APPROVAL';
      }

      const submission = await formRepository.createSubmission({
        formId,
        formVersionId: request.formVersionId,
        data: request.data,
        ipAddress,
        userAgent,
        isTest: isTestMode,
        userId,
        status
      });

      // Create Approval record if enabled
      if (enableApprovals) {
        await approvalRepository.create({
          submissionId: submission.id,
          stepId: 'submission_approval',
          stepName: 'General Submission Approval'
        });
      }

      if (request.assignmentId) {
        await assignmentRepository.updateStatus(request.assignmentId, 'COMPLETED');
        // Optionally link submission to assignment if schema supports it, 
        // but current schema handles relation via metadata or implicit logic
      }

      // Trigger workflows
      let workflowResult;

      // Link any documents found in submission data
      try {
        await this.linkSubmissionDocuments(submission.id, request.data);
      } catch (docError) {
        logger.warn(`[FormService] Failed to link documents for submission ${submission.id}`, docError);
      }

      // Execute workflows asynchronously via queue if any exist
      try {
        const workflows = (form.schema as any)?.workflows || [];

        if (workflows.length > 0) {
          // Pass form entity to allow synchronous execution of critical workflows (e.g. PDF generation)
          const result = await workflowService.dispatchWorkflow(submission.id, 'form_submit', undefined, form, isTestMode);

          if (result.executed) {
            workflowResult = {
              executed: true,
              status: result.executedSync ? 'partially_completed' : 'queued',
              generatedFiles: result.generatedFiles,
              ui: result.ui,
              uiProps: result.uiProps,
              uiPlugin: result.uiPlugin,
              uiScriptUrl: result.uiScriptUrl
            };
          } else {
            workflowResult = { executed: false, status: 'failed' };
          }
        } else {
          workflowResult = { executed: false, status: 'none' };
        }
      } catch (err) {
        logger.error(`Failed to queue workflows for submission ${submission.id}`, err);
      }

      logger.info(`Form submitted: ${formId}, submission: ${submission.id}`);

      const finalResponse = { ...submission, workflowResult };
      // logger.info(`Final Response: ${JSON.stringify(finalResponse)}`);
      return finalResponse;
    } catch (error) {
      logger.error(`Failed to submit form ${formId}:`, error);
      throw error;
    }
  }

  async getUserSubmissions(userId: string, query: FormSubmissionQuery = {}): Promise<{ data: FormSubmissionEntity[]; total: number }> {
    try {
      return await formRepository.findSubmissionsByUserId(userId, query);
    } catch (error) {
      logger.error(`Failed to get submissions for user ${userId}:`, error);
      return { data: [], total: 0 };
    }
  }

  async getAllSubmissions(query: FormSubmissionQuery = {}, tenantId?: string): Promise<{ data: FormSubmissionEntity[]; total: number }> {
    try {
      return await formRepository.findAllSubmissions(query, tenantId);
    } catch (error) {
      logger.error(`Failed to get all submissions:`, error);
      return { data: [], total: 0 };
    }
  }

  async getFormSubmissions(formId: string, userId: string, query: FormSubmissionQuery = {}, tenantId?: string): Promise<{ data: FormSubmissionEntity[]; total: number }> {
    try {
      // Verify form ownership
      const form = await formRepository.getOwnerInfo(formId);
      if (!form || form.userId !== userId) {
        return { data: [], total: 0 };
      }

      // Verify tenant context if provided
      if (tenantId && form.tenantId !== tenantId) {
        return { data: [], total: 0 };
      }

      return await formRepository.findSubmissionsByFormId(formId, query);
    } catch (error) {
      logger.error(`Failed to get submissions for form ${formId}:`, error);
      return { data: [], total: 0 };
    }
  }

  async getSubmissionCount(formId: string, userId: string, tenantId?: string): Promise<number> {
    // Verify ownership
    const form = await formRepository.getOwnerInfo(formId);
    if (!form || form.userId !== userId) {
      throw new Error('Form not found or access denied');
    }

    // Verify tenant context if provided
    if (tenantId && form.tenantId !== tenantId) {
      throw new Error('Access denied: Form belongs to a different tenant');
    }

    return await formRepository.countSubmissions(formId);
  }

  async getSubmission(submissionId: string) {
    // We might want to verify ownership here too, but for now getting raw submission
    // The controller should handle basic checks or we can fetch form to check userId
    const submission = await formRepository.findSubmissionById(submissionId);
    return submission;
  }

  async deleteSubmission(submissionId: string, userId: string, tenantId?: string): Promise<boolean> {
    const submission = await formRepository.findSubmissionById(submissionId);
    if (!submission) return false;

    // Check ownership
    const form = await formRepository.getOwnerInfo(submission.formId);

    // Tenant check
    if (tenantId && form?.tenantId !== tenantId) {
      throw new Error('Access denied: Form belongs to a different tenant');
    }

    // User check (must be form owner or the submitter)
    // NOTE: Superadmin check should happen in controller
    if (form?.userId !== userId && submission.userId !== userId) {
      // If neither form owner nor submitter, deny (unless admin handled in controller)
      // But here we might just throw to be safe if we don't know role
      throw new Error('Access denied');
    }

    return await formRepository.deleteSubmission(submissionId);
  }

  private async linkSubmissionDocuments(submissionId: string, data: any): Promise<void> {
    if (!data || typeof data !== 'object') return;

    const urls = new Set<string>();

    const traverse = (obj: any) => {
      if (!obj) return;

      if (typeof obj === 'string') {
        // Check if string looks like a URL from our storage
        // Assuming uploads are served from /uploads/ or start with http(s)
        if (obj.includes('/uploads/') || obj.startsWith('http')) {
          urls.add(obj);
        }
      } else if (Array.isArray(obj)) {
        obj.forEach(traverse);
      } else if (typeof obj === 'object') {
        // Handle file object structure { url: '...', ... }
        if (obj.url && typeof obj.url === 'string') {
          urls.add(obj.url);
        }
        Object.values(obj).forEach(traverse);
      }
    };

    traverse(data);

    if (urls.size > 0) {
      logger.info(`[FormService] Found ${urls.size} potential document URLs in submission ${submissionId}`);
      for (const url of urls) {
        try {
          const doc = await this.documentService.getDocumentByUrl(url);
          if (doc) {
            await prisma.document.update({
              where: { id: doc.id },
              data: {
                submissionId: submissionId,
                type: 'Submission'
              }
            });
            logger.info(`[FormService] Linked document ${doc.id} to submission ${submissionId}`);
          }
        } catch (e) {
          // Ignore errors for individual URLs (might not be our documents)
        }
      }
    }
  }

  findDataSourceField(form: any, dataSourceId: string): any | null {
    if (!form.schema) return null;

    // Ensure schema is an object
    const schema = typeof form.schema === 'string' ? JSON.parse(form.schema) : form.schema;

    const checkField = (field: any): any | null => {
      if (!field) return null;

      // Check explicit data source property (DataGrid, etc) — matches both the newer
      // DataSourceBinding shape (dataSourceId) and the legacy DataSourceSettings shape
      // (connectionId, an Integration id rather than a DataSource id).
      if (
        field.properties?.dataSource === dataSourceId ||
        field.properties?.dataSource?.dataSourceId === dataSourceId ||
        field.properties?.dataSource?.connectionId === dataSourceId
      ) {
        return field;
      }

      // Check if it's a field that references data sources in other ways
      if (field.dataSourceId === dataSourceId) {
        return field;
      }

      // Recursive check for container fields
      if (field.type === 'section' || field.type === 'container' || field.columns) {
        // Check columns
        if (field.columns) {
          for (const col of field.columns) {
            if (col.fields) {
              for (const childField of col.fields) {
                const found = checkField(childField);
                if (found) return found;
              }
            }
          }
        }
      }

      return null;
    };

    // Traverse pages and fields
    if (schema.pages) {
      for (const page of schema.pages) {
        if (page.sections) {
          for (const section of page.sections) {
            const found = checkField(section);
            if (found) return found;
          }
        }
      }
    }

    return null;
  }

  validateDataSourceAccess(form: any, dataSourceId: string): boolean {
    return this.findDataSourceField(form, dataSourceId) !== null;
  }

  // For an unauthenticated caller, the trusted SQL/GraphQL query template must come from this
  // server-loaded, published form schema — never from the client's own request — so a tampered
  // request can't smuggle in different query text. Returns null if the matched field has no
  // stored query (e.g. table mode, or no field references this data source at all).
  getDataSourceQueryTemplate(form: any, dataSourceId: string): string | null {
    const field = this.findDataSourceField(form, dataSourceId);
    const dataSourceConfig = typeof field?.properties?.dataSource === 'object' ? field.properties.dataSource : null;
    return dataSourceConfig?.query || null;
  }

  // Same trust boundary as getDataSourceQueryTemplate: for an unauthenticated caller, which
  // table/entity a table-mode binding reads must come from this server-loaded, published form
  // schema — never from the client's own request — so a tampered request can't smuggle in a
  // different table. Returns null if the matched field has no stored table binding (e.g. query
  // mode, or no field references this data source at all).
  getDataSourceObjectName(form: any, dataSourceId: string): string | null {
    const field = this.findDataSourceField(form, dataSourceId);
    const dataSourceConfig = typeof field?.properties?.dataSource === 'object' ? field.properties.dataSource : null;
    return dataSourceConfig?.objectName || dataSourceConfig?.tableName || null;
  }

}

export const formService = new FormService();
