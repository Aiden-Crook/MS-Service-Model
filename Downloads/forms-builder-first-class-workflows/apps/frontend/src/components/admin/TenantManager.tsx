'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Plus, Building2, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';

const tenantSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  slug: z.string().min(2, 'Slug must be at least 2 characters')
    .regex(/^[a-z0-9-]+$/, 'Slug must only contain lowercase letters, numbers, and hyphens'),
});

type TenantFormValues = z.infer<typeof tenantSchema>;

export function TenantManager() {
  const { user, organization } = useAuth();
  const { t } = useI18n();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [tenants, setTenants] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [tenantToDelete, setTenantToDelete] = useState<any>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const form = useForm<TenantFormValues>({
    resolver: zodResolver(tenantSchema),
    defaultValues: {
      name: '',
      slug: '',
    },
  });

  // Fetch tenants for the current organization
  const fetchTenants = async () => {
    if (!organization?.id) return;
    
    try {
      const response = await api.get(`/organizations/${organization.id}/tenants`);
      // The controller returns { status: 'success', data: { tenants: [...] } }
      // Axios wraps this in { data: ... }
      // So we need response.data.data.tenants
      setTenants(response.data.data?.tenants || []);
    } catch (error) {
      console.error('Error fetching tenants:', error);
      setTenants([]);
    }
  };

  useEffect(() => {
    fetchTenants();
  }, [organization?.id]);

  const onSubmit = async (data: TenantFormValues) => {
    if (!organization?.id) {
      toast({
        title: t('error'),
        description: t('org_context_missing'),
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      await api.post(`/organizations/${organization.id}/tenants`, data);
      
      toast({
        title: t('success'),
        description: t('tenant_created_success'),
      });
      
      setOpen(false);
      form.reset();
      fetchTenants();
    } catch (error: any) {
      toast({
        title: t('error'),
        description: error.response?.data?.message || t('tenant_create_failed'),
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteTenant = async () => {
    if (!organization?.id || !tenantToDelete) return;

    setIsDeleting(true);
    try {
      await api.delete(`/organizations/${organization.id}/tenants/${tenantToDelete.id}`);
      toast({
        title: t('success'),
        description: t('tenant_deleted_success'),
      });
      setTenantToDelete(null);
      fetchTenants();
    } catch (error: any) {
      toast({
        title: t('error'),
        description: error.response?.data?.error || t('tenant_delete_failed'),
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // Auto-generate slug from name
  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const name = e.target.value;
    form.setValue('name', name);
    
    // Only update slug if it hasn't been manually edited or is empty
    const currentSlug = form.getValues('slug');
    const generatedSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    
    if (!currentSlug || currentSlug === name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, -1)) {
      form.setValue('slug', generatedSlug);
    }
  };

  if (!user || (user.role !== 'superadmin' && user.role !== 'org_admin' && user.role !== 'org_owner')) {
    return null;
  }

  return (
    <div className="p-4 border rounded-lg bg-white shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-gray-500" />
          <h2 className="text-lg font-semibold">{t('tenants')}</h2>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          {t('add_tenant')}
        </Button>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-[500px] max-w-[95vw] sm:max-w-[500px] p-6">
          <SheetHeader>
            <SheetTitle>{t('create_new_tenant')}</SheetTitle>
            <SheetDescription>
              {t('create_tenant_desc')}
            </SheetDescription>
          </SheetHeader>
            
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('tenant_name')}</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g. Marketing Department" 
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
                        <Input placeholder="e.g. marketing-dept" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <SheetFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    {t('cancel')}
                  </Button>
                  <Button type="submit" disabled={isLoading}>
                    {isLoading ? t('creating') : t('create_tenant')}
                  </Button>
                </SheetFooter>
              </form>
            </Form>
          </SheetContent>
        </Sheet>

        <div className="space-y-2">
        {tenants.length === 0 ? (
          <p className="text-sm text-gray-500 text-center py-4">{t('no_tenants_found')}</p>
        ) : (
          tenants.map((tenant) => (
            <div 
              key={tenant.id} 
              className="flex items-center justify-between p-3 bg-gray-50 rounded-md border hover:border-primary-200 transition-colors"
            >
              <div>
                <p className="font-medium text-sm">{tenant.name}</p>
                <p className="text-xs text-gray-500">{tenant.slug}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  onClick={() => setTenantToDelete(tenant)}
                  title={t('delete_tenant')}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      <AlertDialog open={!!tenantToDelete} onOpenChange={(isOpen) => !isOpen && setTenantToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('delete_tenant')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('delete_tenant_warning', { name: tenantToDelete?.name })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteTenant}
              disabled={isDeleting}
              className="bg-red-600 hover:bg-red-700 focus:ring-red-600"
            >
              {isDeleting ? t('deleting') : t('delete_tenant')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
