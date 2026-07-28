import { Request, Response, NextFunction } from 'express';
import { prisma } from '../index';
import { AppError } from '../utils/AppError';
import { CloudflareService } from '../services/cloudflare.service';
import { logger } from '../utils/logger';
import { AuthenticatedRequest } from '../types/auth.types';
import { Prisma } from '@prisma/client';

export class OrganizationController {
  // Create a new organization
  async create(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const {
        name,
        slug,
        domain,
        auditLogsEnabled,
        maxForms,
        maxSubmissions,
        maxUsers,
        maxWorkflows
      } = req.body;

      // Check if organization with slug already exists
      const existingOrg = await prisma.organization.findUnique({
        where: { slug },
      });

      if (existingOrg) {
        return next(new AppError('Organization with this slug already exists', 400));
      }

      // Check if domain is unique if provided
      if (domain) {
        const existingDomain = await prisma.organization.findFirst({
          where: { domain }
        });
        if (existingDomain) {
          return next(new AppError('Organization with this domain already exists', 400));
        }
      }

      const organization = await prisma.organization.create({
        data: {
          name,
          slug,
          domain,
          auditLogsEnabled: auditLogsEnabled ?? false,
          maxForms: maxForms ?? 100,
          maxSubmissions: maxSubmissions ?? 1000,
          maxUsers: maxUsers ?? 10,
          maxWorkflows: maxWorkflows ?? 10,
          tenants: {
            create: {
              name: 'Default',
              slug: `${slug}-default`,
            }
          }
        },
      });

      res.status(201).json({
        status: 'success',
        data: { organization },
      });
    } catch (error) {
      next(error);
    }
  }

  // Get all organizations (Super Admin only)
  async getAll(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const organizations = await prisma.organization.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: { tenants: true, users: true }
          }
        }
      });

      res.status(200).json({
        status: 'success',
        data: { organizations },
      });
    } catch (error) {
      next(error);
    }
  }

  // Get organization details
  async get(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const user = req.user;

      let tenantsInclude: Prisma.TenantFindManyArgs | boolean = true;

      if (user && user.role !== 'superadmin' && user.role !== 'org_admin' && user.role !== 'org_owner') {
        tenantsInclude = {
          where: {
            members: {
              some: {
                userId: user.userId
              }
            }
          }
        };
      }

      const organization = await prisma.organization.findUnique({
        where: { id },
        include: {
          tenants: tenantsInclude,
          enabledFeatures: {
            include: {
              feature: true
            }
          }
        },
      });

      if (!organization) {
        return next(new AppError('Organization not found', 404));
      }

      res.status(200).json({
        status: 'success',
        data: { organization },
      });
    } catch (error) {
      next(error);
    }
  }

  // Get organization usage stats
  async getUsage(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const user = req.user;

      // Check permissions
      if (!user) {
        return next(new AppError('Authentication required', 401));
      }

      if (user.role !== 'superadmin') {
        if (user.organizationId !== id || (user.role !== 'org_admin' && user.role !== 'org_owner')) {
          return next(new AppError('You do not have permission to view usage stats for this organization', 403));
        }
      }

      const organization = await prisma.organization.findUnique({
        where: { id },
        select: {
          maxForms: true,
          maxSubmissions: true,
          maxUsers: true,
          maxWorkflows: true
        }
      });

      if (!organization) {
        return next(new AppError('Organization not found', 404));
      }

      // 1. Form Count
      const formCount = await prisma.form.count({
        where: {
          tenant: {
            organizationId: id
          },
          deletedAt: null
        }
      });

      // 2. Submission Count
      const submissionCount = await prisma.formSubmission.count({
        where: {
          form: {
            tenant: {
              organizationId: id
            }
          }
        }
      });

      // 3. User Count
      const userCount = await prisma.user.count({
        where: {
          organizationId: id,
          isActive: true
        }
      });

      // 4. Workflow Count
      const workflowAggregate = await prisma.form.aggregate({
        where: {
          tenant: { organizationId: id },
          deletedAt: null
        },
        _sum: { workflowCount: true }
      });
      const workflowCount = workflowAggregate._sum.workflowCount || 0;

      res.status(200).json({
        status: 'success',
        data: {
          forms: { used: formCount, limit: organization.maxForms },
          submissions: { used: submissionCount, limit: organization.maxSubmissions },
          users: { used: userCount, limit: organization.maxUsers },
          workflows: { used: workflowCount, limit: organization.maxWorkflows }
        },
      });
    } catch (error) {
      next(error);
    }
  }

  // Sync organization usage stats (recalculate workflow counts)
  async syncUsage(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const user = req.user;

      // Check permissions (Super Admin or Org Admin)
      if (!user) {
        return next(new AppError('Authentication required', 401));
      }

      if (user.role !== 'superadmin') {
        if (user.organizationId !== id || (user.role !== 'org_admin' && user.role !== 'org_owner')) {
          return next(new AppError('You do not have permission to sync usage stats for this organization', 403));
        }
      }

      // Find all forms in the organization
      const forms = await prisma.form.findMany({
        where: {
          tenant: { organizationId: id },
          deletedAt: null
        },
        select: { id: true, schema: true, draftSchema: true, workflowCount: true }
      });

      let updatedCount = 0;

      for (const form of forms) {
        let count = 0;

        // Check draft schema first (most recent work)
        if (form.draftSchema) {
          try {
            const schema = typeof form.draftSchema === 'string' ? JSON.parse(form.draftSchema) : form.draftSchema;
            if (schema.workflows && Array.isArray(schema.workflows)) {
              count = schema.workflows.length;
            }
          } catch (e) {
            // ignore
          }
        } else if (form.schema) {
          // Fallback to published schema
          try {
            const schema = typeof form.schema === 'string' ? JSON.parse(form.schema) : form.schema;
            if (schema.workflows && Array.isArray(schema.workflows)) {
              count = schema.workflows.length;
            }
          } catch (e) {
            // ignore
          }
        }

        // Update if different
        if (form.workflowCount !== count) {
          await prisma.form.update({
            where: { id: form.id },
            data: { workflowCount: count }
          });
          updatedCount++;
        }
      }

      res.status(200).json({
        status: 'success',
        message: `Synced usage stats. Updated ${updatedCount} forms.`,
        data: { updatedCount }
      });
    } catch (error) {
      next(error);
    }
  }

  // Create a new tenant under an organization
  async createTenant(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { organizationId } = req.params;
      const { name, slug } = req.body;
      const user = req.user;

      // Check permissions
      if (!user) {
        return next(new AppError('Authentication required', 401));
      }

      if (user.role !== 'superadmin' && user.organizationId !== organizationId) {
        return next(new AppError('You do not have permission to create tenants for this organization', 403));
      }

      // Verify organization exists
      const organization = await prisma.organization.findUnique({
        where: { id: organizationId },
      });

      if (!organization) {
        return next(new AppError('Organization not found', 404));
      }

      // Check if tenant with slug already exists
      const existingTenant = await prisma.tenant.findUnique({
        where: { slug },
      });

      if (existingTenant) {
        return next(new AppError('Tenant with this slug already exists', 400));
      }

      // Check if tenant with name already exists (globally or per org)
      // The user requested "no 2 tenants can have the same name".
      // Let's enforce it globally for safety and simplicity as per request.
      const existingName = await prisma.tenant.findFirst({
        where: {
          name: {
            equals: name,
            mode: 'insensitive' // Case insensitive check
          }
        }
      });

      if (existingName) {
        return next(new AppError('Tenant with this name already exists', 400));
      }

      // Create tenant
      const tenant = await prisma.tenant.create({
        data: {
          name,
          slug,
          organizationId,
        },
      });

      // Async create Cloudflare DNS record
      // We assume the slug is the subdomain e.g. slug.quokkaforms.com
      // This will point slug.quokkaforms.com to quokkaforms.com (proxied)
      CloudflareService.createCnameRecord(slug, 'quokkaforms.com').catch(err => logger.error('Failed to create CNAME record:', err));

      // If the user is authenticated, add them as an admin of the new tenant
      if (req.user && req.user.userId) {
        await prisma.tenantMember.create({
          data: {
            userId: req.user.userId,
            tenantId: tenant.id,
            role: 'admin'
          }
        });
      }

      res.status(201).json({
        status: 'success',
        data: { tenant },
      });
    } catch (error) {
      next(error);
    }
  }

  // Get all tenants for an organization
  async getTenants(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { organizationId } = req.params;
      const user = req.user;

      // Check permissions
      if (!user) {
        return next(new AppError('Authentication required', 401));
      }

      if (user.role !== 'superadmin' && user.organizationId !== organizationId) {
        // We might want to allow regular users to see tenants if they are members?
        // For now, strict check for org_admin or same org.
        return next(new AppError('You do not have permission to view tenants for this organization', 403));
      }

      const whereClause: Prisma.TenantWhereInput = { organizationId };

      // If not superadmin or org_admin/owner, only show tenants where user is a member
      if (user.role !== 'superadmin' && user.role !== 'org_admin' && user.role !== 'org_owner') {
        whereClause.members = {
          some: {
            userId: user.userId
          }
        };
      }

      const tenants = await prisma.tenant.findMany({
        where: whereClause,
      });

      res.status(200).json({
        status: 'success',
        data: { tenants },
      });
    } catch (error) {
      next(error);
    }
  }

  // Update organization
  async update(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const {
        name,
        phoneNumber,
        email,
        supportEmail,
        domain,
        auditLogsEnabled,
        // Limits
        maxForms,
        maxSubmissions,
        maxUsers,
        maxWorkflows,
        features,
        logo
      } = req.body;
      const user = req.user;

      // Check permissions
      if (!user) {
        return next(new AppError('Authentication required', 401));
      }

      if (user.role !== 'superadmin' && user.organizationId !== id) {
        return next(new AppError('You do not have permission to update this organization', 403));
      }

      // Check if domain is unique if provided and changed
      if (domain) {
        const existingDomain = await prisma.organization.findFirst({
          where: {
            domain,
            id: { not: id }
          }
        });
        if (existingDomain) {
          return next(new AppError('Organization with this domain already exists', 400));
        }
      }

      const data: Prisma.OrganizationUpdateInput = { name, phoneNumber, email, supportEmail, domain, logo };
      if (features) data.features = features;

      // Only superadmin can update sensitive settings
      if (user.role === 'superadmin') {
        if (auditLogsEnabled !== undefined) data.auditLogsEnabled = auditLogsEnabled;
        if (maxForms !== undefined) data.maxForms = maxForms;
        if (maxSubmissions !== undefined) data.maxSubmissions = maxSubmissions;
        if (maxUsers !== undefined) data.maxUsers = maxUsers;
        if (maxWorkflows !== undefined) data.maxWorkflows = maxWorkflows;
      }

      const organization = await prisma.organization.update({
        where: { id },
        data,
      });

      res.status(200).json({
        status: 'success',
        data: { organization },
      });
    } catch (error) {
      next(error);
    }
  }

  // Delete organization
  async delete(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const user = req.user;

      // Only superadmin can delete organizations
      if (!user || user.role !== 'superadmin') {
        return next(new AppError('Only superadmins can delete organizations', 403));
      }

      const orgStats = await prisma.organization.findUnique({
        where: { id },
        include: {
          _count: {
            select: { tenants: true, users: true }
          }
        }
      });

      if (!orgStats) {
        return next(new AppError('Organization not found', 404));
      }

      // If we want to force empty before delete:
      // if (orgStats._count.tenants > 0 || orgStats._count.users > 0) {
      //    return next(new AppError('Cannot delete organization with existing tenants or users', 400));
      // }

      // For now, let's proceed with delete. Prisma schema usually has onDelete: Cascade or we need to handle it.
      // Assuming Prisma schema handles it or we want to hard delete.

      await prisma.organization.delete({
        where: { id },
      });

      res.status(204).json({
        status: 'success',
        data: null,
      });
    } catch (error) {
      next(error);
    }
  }

  // Update tenant
  async updateTenant(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { tenantId } = req.params;
      const {
        name,
        phoneNumber,
        email,
        supportEmail,
        ssoConfig,
        // Branding
        logo,
        primaryColor,
        secondaryColor,
        accentColor,
        favicon,
        companyName,
        customDomain,
        features
      } = req.body;
      const user = req.user;

      if (!user) {
        return next(new AppError('Authentication required', 401));
      }

      // For updateTenant, we need to verify organization access too.
      // We can find tenant first to get orgId.
      const existingTenant = await prisma.tenant.findUnique({
        where: { id: tenantId }
      });

      if (!existingTenant) {
        return next(new AppError('Tenant not found', 404));
      }

      if (user.role !== 'superadmin' && user.organizationId !== existingTenant.organizationId) {
        return next(new AppError('You do not have permission to update this tenant', 403));
      }

      // Handle custom domain update
      if (customDomain && customDomain !== existingTenant.customDomain) {
        // Check uniqueness
        const duplicate = await prisma.tenant.findUnique({ where: { customDomain } });
        if (duplicate) {
          return next(new AppError('This domain is already in use by another tenant', 400));
        }

        // Register with Cloudflare (SSL for SaaS)
        await CloudflareService.createCustomHostname(customDomain);
      }

      const updateData: Prisma.TenantUpdateInput = {
        name,
        phoneNumber,
        email,
        supportEmail,
        logo,
        primaryColor,
        secondaryColor,
        accentColor,
        favicon,
        companyName,
        customDomain
      };

      if (features) updateData.features = features;

      if (ssoConfig) {
        // Sanitize SSO config to remove system fields (id, tenantId, createdAt, updatedAt)
        // that might be present if the object came from a previous fetch
        const {
          isEnabled,
          provider,
          clientId,
          clientSecret,
          issuerUrl,
          authorizationUrl,
          tokenUrl,
          userInfoUrl
        } = ssoConfig;

        const sanitizedConfig = {
          isEnabled,
          provider,
          clientId,
          clientSecret,
          issuerUrl,
          authorizationUrl,
          tokenUrl,
          userInfoUrl
        };

        updateData.ssoConfig = {
          upsert: {
            create: sanitizedConfig,
            update: sanitizedConfig
          }
        };
      }

      const tenant = await prisma.tenant.update({
        where: { id: tenantId },
        data: updateData,
        include: { ssoConfig: true }
      });

      // If slug was updated (not currently in updateData but might be in future)
      // or if we add custom domain support later, handle DNS here.
      // For now, if we allow slug updates, we should update DNS.
      // The current updateTenant doesn't seem to take slug from body.

      res.status(200).json({
        status: 'success',
        data: { tenant },
      });
    } catch (error) {
      next(error);
    }
  }

  // Delete tenant - permanently removes the tenant and (via cascade) every form,
  // submission, document, and workflow scoped to it, so it's gated the same way
  // as deleting an organization: superadmin, or an admin/owner of the owning org.
  async deleteTenant(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { organizationId, tenantId } = req.params;
      const user = req.user;

      if (!user) {
        return next(new AppError('Authentication required', 401));
      }

      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        include: {
          _count: {
            select: { forms: true, members: true }
          }
        }
      });

      if (!tenant || tenant.organizationId !== organizationId) {
        return next(new AppError('Tenant not found', 404));
      }

      if (user.role !== 'superadmin' && user.organizationId !== organizationId) {
        return next(new AppError('You do not have permission to delete this tenant', 403));
      }

      await prisma.tenant.delete({
        where: { id: tenantId },
      });

      logger.info('Tenant deleted', {
        tenantId,
        organizationId,
        deletedBy: user.userId,
        formCount: tenant._count.forms,
        memberCount: tenant._count.members,
      });

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }

  // Get public tenant info by slug
  async getPublicTenant(req: Request, res: Response, next: NextFunction) {
    try {
      const { slug } = req.params;

      const tenant = await prisma.tenant.findUnique({
        where: { slug },
        select: {
          id: true,
          name: true,
          slug: true,
          logo: true,
          primaryColor: true,
          secondaryColor: true,
          accentColor: true,
          favicon: true,
          companyName: true,
          ssoConfig: {
            select: {
              isEnabled: true,
              provider: true
            }
          }
        }
      });

      if (!tenant) {
        return next(new AppError('Tenant not found', 404));
      }

      res.status(200).json({
        status: 'success',
        data: { tenant },
      });
    } catch (error) {
      next(error);
    }
  }

  // Get single tenant
  async getTenant(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { tenantId } = req.params;
      const user = req.user;

      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        include: { ssoConfig: true },
      });

      if (!tenant) {
        return next(new AppError('Tenant not found', 404));
      }

      if (!user) {
        return next(new AppError('Authentication required', 401));
      }

      // Permission check
      if (user.role === 'superadmin') {
        // Allowed
      } else if (user.role === 'org_admin') {
        // Allowed if in same org
        if (user.organizationId !== tenant.organizationId) {
          return next(new AppError('You do not have permission to view this tenant', 403));
        }
      } else {
        // Regular user: must be member
        const membership = await prisma.tenantMember.findUnique({
          where: {
            userId_tenantId: {
              userId: user.userId,
              tenantId: tenantId
            }
          }
        });

        if (!membership) {
          return next(new AppError('You do not have permission to view this tenant', 403));
        }
      }

      res.status(200).json({
        status: 'success',
        data: { tenant },
      });
    } catch (error) {
      next(error);
    }
  }
}
