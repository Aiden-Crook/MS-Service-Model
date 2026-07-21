'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { Building2, Plus, Globe, Pencil, Trash2, AlertTriangle, ChevronDown, ChevronRight, ExternalLink, FileText } from 'lucide-react';
import { api } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Organization, Tenant } from '@/types/organization';
import { OrganizationUsage } from '@/components/admin/OrganizationUsage';
import { useRouter } from 'next/navigation';

type OrgFormValues = {
  name: string;
  slug: string;
  domain?: string;
  auditLogsEnabled: boolean;
  maxForms: number;
  maxSubmissions: number;
  maxUsers: number;
  maxWorkflows: number;
};

export function GlobalOrgManager() {
  const { user } = useAuth();
  const { t } = useI18n();
  const { toast } = useToast();
  const router = useRouter();

  const orgSchema = useMemo(() => z.object({
    name: z.string().min(2, t('name_min_length')),
    slug: z.string().min(2, t('slug_min_length'))
      .regex(/^[a-z0-9-]+$/, t('slug_regex_error')),
    domain: z.string().optional(),
    auditLogsEnabled: z.boolean().default(false),
    maxForms: z.coerce.number().min(0).default(100),
    maxSubmissions: z.coerce.number().min(0).default(1000),
    maxUsers: z.coerce.number().min(0).default(10),
    maxWorkflows: z.coerce.number().min(0).default(10),
  }), [t]);

  const tenantSchema = useMemo(() => z.object({
    name: z.string().min(2, t('name_min_length')),
    slug: z.string().min(2, t('slug_min_length'))
      .regex(/^[a-z0-9-]+$/, t('slug_regex_error')),
  }), [t]);

  type TenantFormValues = z.infer<typeof tenantSchema>;

  const [open, setOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [createTenantOpen, setCreateTenantOpen] = useState(false);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isTenantLoading, setIsTenantLoading] = useState(false);
  const [editingOrg, setEditingOrg] = useState<Organization | null>(null);
  const [deletingOrg, setDeletingOrg] = useState<Organization | null>(null);
  const [selectedOrgForTenant, setSelectedOrgForTenant] = useState<Organization | null>(null);
  
  // Tenant expansion state
  const [expandedOrgId, setExpandedOrgId] = useState<string | null>(null);
  const [orgTenants, setOrgTenants] = useState<Tenant[]>([]);
  const [loadingTenants, setLoadingTenants] = useState(false);

  const form = useForm<OrgFormValues>({
    resolver: zodResolver(orgSchema) as any,
    defaultValues: {
      name: '',
      slug: '',
      domain: '',
      auditLogsEnabled: false,
      maxForms: 100,
      maxSubmissions: 1000,
      maxUsers: 10,
      maxWorkflows: 10,
    },
  });

  const tenantForm = useForm<TenantFormValues>({
    resolver: zodResolver(tenantSchema),
    defaultValues: {
      name: '',
      slug: '',
    },
  });

  const fetchOrgs = async () => {
    try {
      const response = await api.get('/organizations');
      setOrgs(response.data.data?.organizations || []);
    } catch (error) {
      console.error('Error fetching organizations:', error);
      setOrgs([]);
    }
  };

  useEffect(() => {
    fetchOrgs();
  }, []);

  const resetForm = () => {
    form.reset({
      name: '',
      slug: '',
      domain: '',
      auditLogsEnabled: false,
      maxForms: 100,
      maxSubmissions: 1000,
      maxUsers: 10,
      maxWorkflows: 10,
    });
    setEditingOrg(null);
  };

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (!isOpen) {
      resetForm();
    }
  };

  const handleEdit = (org: Organization) => {
    setEditingOrg(org);
    form.reset({
      name: org.name,
      slug: org.slug,
      domain: org.domain || '',
      auditLogsEnabled: org.auditLogsEnabled || false,
      maxForms: org.maxForms ?? 100,
      maxSubmissions: org.maxSubmissions ?? 1000,
      maxUsers: org.maxUsers ?? 10,
      maxWorkflows: org.maxWorkflows ?? 10,
    });
    setOpen(true);
  };

  const handleDeleteClick = (org: Organization) => {
    setDeletingOrg(org);
    setDeleteOpen(true);
  };

  const confirmDelete = async () => {
    if (!deletingOrg) return;
    
    setIsLoading(true);
    try {
      await api.delete(`/organizations/${deletingOrg.id}`);
      toast({
        title: t('success'),
        description: t('org_deleted_success'),
      });
      setDeleteOpen(false);
      setDeletingOrg(null);
      fetchOrgs();
    } catch (error: any) {
      toast({
        title: t('error'),
        description: error.response?.data?.message || t('org_delete_failed'),
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = async (data: OrgFormValues) => {
    setIsLoading(true);
    try {
      if (editingOrg) {
        await api.patch(`/organizations/${editingOrg.id}`, data);
        toast({
          title: t('success'),
          description: t('org_updated_success'),
        });
      } else {
        await api.post('/organizations', data);
        toast({
          title: t('success'),
          description: t('org_created_success'),
        });
      }
      
      setOpen(false);
      resetForm();
      fetchOrgs();
    } catch (error: any) {
      toast({
        title: t('error'),
        description: error.response?.data?.message || (editingOrg ? t('org_update_failed') : t('org_create_failed')),
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleTenantSubmit = async (data: TenantFormValues) => {
    if (!selectedOrgForTenant) return;

    setIsTenantLoading(true);
    try {
      await api.post(`/organizations/${selectedOrgForTenant.id}/tenants`, data);
      toast({
        title: t('success'),
        description: t('tenant_created_success'),
      });
      
      setCreateTenantOpen(false);
      tenantForm.reset();
      
      // Refresh tenants list for this org
      if (expandedOrgId === selectedOrgForTenant.id) {
        const res = await api.get(`/organizations/${selectedOrgForTenant.id}/tenants`);
        setOrgTenants(res.data.data.tenants || []);
      }
      
      // Refresh org list to update counts
      fetchOrgs();
    } catch (error: any) {
      toast({
        title: t('error'),
        description: error.response?.data?.message || t('tenant_create_failed'),
        variant: "destructive",
      });
    } finally {
      setIsTenantLoading(false);
    }
  };

  const handleCreateTenantClick = (org: Organization) => {
    setSelectedOrgForTenant(org);
    tenantForm.reset({
        name: '',
        slug: '',
    });
    setCreateTenantOpen(true);
  };

  // Auto-generate slug from name for Tenant
  const handleTenantNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const name = e.target.value;
    tenantForm.setValue('name', name);
    
    const currentSlug = tenantForm.getValues('slug');
    const generatedSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    
    if (!currentSlug || currentSlug === name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, -1)) {
        tenantForm.setValue('slug', generatedSlug);
    }
  };

  // Auto-generate slug from name
  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const name = e.target.value;
    form.setValue('name', name);
    
    if (!editingOrg) {
        const currentSlug = form.getValues('slug');
        const generatedSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        
        if (!currentSlug || currentSlug === name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, -1)) {
          form.setValue('slug', generatedSlug);
        }
    }
  };

  const handleExpandOrg = async (orgId: string) => {
      if (expandedOrgId === orgId) {
          setExpandedOrgId(null);
          setOrgTenants([]);
          return;
      }
      setExpandedOrgId(orgId);
      setLoadingTenants(true);
      try {
          const res = await api.get(`/organizations/${orgId}/tenants`);
          setOrgTenants(res.data.data.tenants || []);
      } catch (e) {
          console.error(e);
          toast({ title: t('error'), description: t('tenants_load_failed'), variant: "destructive" });
      } finally {
          setLoadingTenants(false);
      }
  };

  const handleManageTenant = (tenantId: string, org: Organization) => {
      localStorage.setItem('currentTenantId', tenantId);
      localStorage.setItem('organization', JSON.stringify({ id: org.id, name: org.name, slug: org.slug }));
      toast({
        title: t('switching_context'),
        description: t('switching_to_tenant'),
      });
      // Force reload to apply new tenant context
      window.location.href = '/admin/forms';
  };

  if (!user || user.role !== 'superadmin') {
    return null;
  }

  return (
    <div className="p-4 border rounded-lg bg-white shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-gray-500" />
          <h2 className="text-lg font-semibold">{t('global_organizations')}</h2>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            {t('add_organization')}
        </Button>

        {/* Create/Edit Sheet */}
        <Sheet open={open} onOpenChange={handleOpenChange}>
          <SheetContent side="right" className="w-[500px] max-w-[95vw] sm:max-w-[500px] p-6">
            <SheetHeader>
              <SheetTitle>{editingOrg ? t('edit_organization') : t('create_new_organization')}</SheetTitle>
              <SheetDescription>
                {editingOrg ? t('update_org_details') : t('create_org_desc')}
              </SheetDescription>
            </SheetHeader>
            
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('org_name')}</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g. Acme Corp" 
                          {...field} 
                          onChange={handleNameChange}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="slug"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('url_slug')}</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. acme-corp" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                    control={form.control}
                    name="domain"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('domain_optional')}</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. company.com" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="auditLogsEnabled"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">{t('enable_audit_logs')}</FormLabel>
                          <div className="text-sm text-muted-foreground">
                            {t('enable_audit_logs_desc')}
                          </div>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="maxForms"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('max_forms')}</FormLabel>
                          <FormControl>
                            <Input type="number" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="maxSubmissions"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('max_submissions')}</FormLabel>
                          <FormControl>
                            <Input type="number" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="maxUsers"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('max_users')}</FormLabel>
                          <FormControl>
                            <Input type="number" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="maxWorkflows"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('max_workflows')}</FormLabel>
                          <FormControl>
                            <Input type="number" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <SheetFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    {t('cancel')}
                  </Button>
                  <Button type="submit" disabled={isLoading}>
                    {isLoading ? t('saving') : (editingOrg ? t('update_organization') : t('create_organization'))}
                  </Button>
                </SheetFooter>
              </form>
            </Form>
          </SheetContent>
        </Sheet>

        {/* Delete Confirmation Sheet */}
        <Sheet open={deleteOpen} onOpenChange={setDeleteOpen}>
            <SheetContent side="right" className="w-[400px] max-w-[95vw] sm:max-w-[400px]">
                <SheetHeader>
                    <SheetTitle className="flex items-center gap-2 text-destructive">
                        <AlertTriangle className="h-5 w-5" />
                        {t('delete_organization')}
                    </SheetTitle>
                    <SheetDescription>
                        {t('delete_org_confirm').replace('{name}', deletingOrg?.name || '')}
                    </SheetDescription>
                </SheetHeader>
                <SheetFooter>
                    <Button variant="outline" onClick={() => setDeleteOpen(false)}>{t('cancel')}</Button>
                    <Button variant="destructive" onClick={confirmDelete} disabled={isLoading}>
                        {isLoading ? t('deleting') : t('delete')}
                    </Button>
                </SheetFooter>
            </SheetContent>
        </Sheet>

        {/* Create Tenant Sheet */}
        <Sheet open={createTenantOpen} onOpenChange={setCreateTenantOpen}>
            <SheetContent side="right" className="w-[400px] max-w-[95vw] sm:max-w-[400px] p-6">
                <SheetHeader>
                    <SheetTitle>{t('create_new_tenant')}</SheetTitle>
                    <SheetDescription>
                        {t('create_tenant_desc_for_org').replace('{orgName}', selectedOrgForTenant?.name || '')}
                    </SheetDescription>
                </SheetHeader>

                <Form {...tenantForm}>
                    <form onSubmit={tenantForm.handleSubmit(handleTenantSubmit)} className="space-y-4">
                        <FormField
                            control={tenantForm.control}
                            name="name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t('tenant_name')}</FormLabel>
                                    <FormControl>
                                        <Input
                                            placeholder="e.g. Marketing Department"
                                            {...field}
                                            onChange={handleTenantNameChange}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={tenantForm.control}
                            name="slug"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{t('url_slug')}</FormLabel>
                                    <FormControl>
                                        <Input placeholder="e.g. marketing-dept" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <SheetFooter>
                            <Button type="button" variant="outline" onClick={() => setCreateTenantOpen(false)}>
                                {t('cancel')}
                            </Button>
                            <Button type="submit" disabled={isTenantLoading}>
                                {isTenantLoading ? t('creating') : t('create_tenant')}
                            </Button>
                        </SheetFooter>
                    </form>
                </Form>
            </SheetContent>
        </Sheet>
      </div>

      <div className="space-y-2">
        {orgs.length === 0 ? (
          <p className="text-sm text-gray-500 text-center py-4">{t('no_orgs_found')}</p>
        ) : (
          <div className="grid gap-3">
            {orgs.map((org) => (
              <div key={org.id} className="border rounded-md overflow-hidden">
                  <div 
                    className={`flex items-center justify-between p-3 bg-gray-50 hover:bg-gray-100 transition-colors cursor-pointer ${expandedOrgId === org.id ? 'bg-gray-100' : ''}`}
                    onClick={() => handleExpandOrg(org.id)}
                  >
                    <div className="flex items-center gap-3">
                      {expandedOrgId === org.id ? (
                          <ChevronDown className="h-4 w-4 text-gray-500" />
                      ) : (
                          <ChevronRight className="h-4 w-4 text-gray-500" />
                      )}
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-sm">{org.name}</p>
                          {org.domain && <Badge variant="secondary" className="text-xs">{org.domain}</Badge>}
                        </div>
                        <p className="text-xs text-gray-500">{t('slug')}: {org.slug}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-gray-500">
                      <span className="hidden sm:inline">{org._count?.tenants || 0} {t('tenants')}</span>
                      <span className="hidden sm:inline">{org._count?.users || 0} {t('users_count')}</span>
                      
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(org)}>
                            <Pencil className="h-4 w-4 text-gray-500" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-destructive" onClick={() => handleDeleteClick(org)}>
                            <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Content: Tenants List */}
                  {expandedOrgId === org.id && (
                      <div className="bg-white p-4 border-t">
                          <OrganizationUsage organizationId={org.id} />

                          <div className="flex items-center justify-between mb-3">
                              <h4 className="text-sm font-semibold text-gray-700">{t('tenants')}</h4>
                              <Button size="sm" variant="outline" className="h-8" onClick={() => handleCreateTenantClick(org)}>
                                  <Plus className="h-3 w-3 mr-1" />
                                  {t('add_tenant')}
                              </Button>
                          </div>
                          {loadingTenants ? (
                              <div className="text-center py-2 text-sm text-gray-500">{t('loading_tenants')}</div>
                          ) : orgTenants.length === 0 ? (
                              <div className="text-center py-2 text-sm text-gray-500">{t('no_tenants_found')}</div>
                          ) : (
                              <div className="grid gap-2">
                                  {orgTenants.map((tenant) => (
                                      <div key={tenant.id} className="flex items-center justify-between p-2 border rounded-md hover:bg-gray-50">
                                          <div className="flex items-center gap-2">
                                              <Building2 className="h-4 w-4 text-gray-400" />
                                              <div>
                                                  <p className="text-sm font-medium">{tenant.name}</p>
                                                  <p className="text-xs text-gray-500">{tenant.slug}</p>
                                              </div>
                                          </div>
                                          <Button 
                                              size="sm" 
                                              variant="outline" 
                                              className="h-8 text-xs"
                                              onClick={() => handleManageTenant(tenant.id, org)}
                                          >
                                              <ExternalLink className="h-3 w-3 mr-1" />
                                              {t('manage')}
                                          </Button>
                                      </div>
                                  ))}
                              </div>
                          )}
                      </div>
                  )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
