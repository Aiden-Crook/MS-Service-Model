'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { api, BACKEND_URL } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/components/ui/use-toast';
import { Loader2, Upload, X, Lock } from 'lucide-react';
import { useFeatures } from '@/hooks/useFeatures';
import { GlobalRole } from '@/types/rbac.types';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from '@/components/ui/form';
import { zAustralianPhone } from '@/lib/phone-validation';

import { Organization } from '@/types/organization';

const organizationSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  phoneNumber: zAustralianPhone.optional().or(z.literal('')),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  supportEmail: z.string().email('Invalid email address').optional().or(z.literal('')),
  domain: z.string().optional(),
  logo: z.string().optional().or(z.literal('')),
});

type OrganizationFormValues = z.infer<typeof organizationSchema>;

export function OrganizationSettings() {
  const { organization, user } = useAuth();
  const { isEnabled, logUsage } = useFeatures();
  const { t } = useI18n();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const form = useForm<OrganizationFormValues>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: '',
      phoneNumber: '',
      email: '',
      supportEmail: '',
      domain: '',
      logo: '',
    }
  });

  useEffect(() => {
    if (organization?.id) {
      const fetchOrg = async () => {
        try {
          const res = await api.get(`/organizations/${organization.id}`);
          const org: Organization = res.data.data.organization;
          form.reset({
            name: org.name || '',
            phoneNumber: org.phoneNumber || '',
            email: org.email || '',
            supportEmail: org.supportEmail || '',
            domain: org.domain || '',
            logo: org.logo || '',
          });
        } catch (error) {
          console.error('Failed to fetch organization', error);
          toast({
            title: t('error'),
            description: t('fetch_org_failed'),
            variant: 'destructive',
          });
        }
      };
      fetchOrg();
    }
  }, [organization?.id, t, toast, form]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingLogo(true);
    try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('type', 'System');
        
        const res = await api.post('/integrations/upload', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });
        
        if (res.data.success && res.data.filePath) {
            form.setValue('logo', res.data.filePath, { shouldDirty: true });
            toast({
                title: t('success'),
                description: 'Logo uploaded successfully',
            });
        }
    } catch (error) {
        console.error('Failed to upload logo', error);
        toast({
            title: t('error'),
            description: 'Failed to upload logo',
            variant: 'destructive',
        });
    } finally {
        setUploadingLogo(false);
    }
  };

  const onSubmit = async (data: OrganizationFormValues) => {
    if (!organization?.id) return;

    setLoading(true);
    try {
      await api.patch(`/organizations/${organization.id}`, data);
      
      // Log usage of premium features if updated
      if (data.domain && isEnabled('custom-domains')) {
        logUsage('custom-domains', 'update_domain', { domain: data.domain });
      }
      if (data.logo && isEnabled('white-labeling')) {
        logUsage('white-labeling', 'update_logo');
      }

      toast({
        title: t('org_updated_title'),
        description: t('org_updated_desc'),
      });
    } catch (error) {
      toast({
        title: t('error'),
        description: t('org_update_failed_desc'),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  if (!organization) return <div>{t('no_org_selected')}</div>;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 max-w-xl">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('org_name')}</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="domain"
          render={({ field }) => (
            <FormItem className={!isEnabled('custom-domains') ? "opacity-60 pointer-events-none" : ""}>
              <FormLabel className="flex items-center">
                {t('auto_join_domain')}
                {!isEnabled('custom-domains') && <Lock className="ml-2 h-3 w-3" />}
              </FormLabel>
              <FormControl>
                <Input {...field} placeholder="company.com" disabled={!isEnabled('custom-domains')} />
              </FormControl>
              <FormDescription>
                {t('auto_join_domain_desc')}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="phoneNumber"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('phone_number')}</FormLabel>
              <FormControl>
                <Input {...field} placeholder="0412 345 678" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('company_email')}</FormLabel>
              <FormControl>
                <Input {...field} type="email" placeholder="info@company.com" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="supportEmail"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('support_email')}</FormLabel>
              <FormControl>
                <Input {...field} type="email" placeholder="support@company.com" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className={cn("space-y-4 pt-4 border-t", !isEnabled('white-labeling') && "opacity-60 pointer-events-none")}>
          <h3 className="text-lg font-medium flex items-center">
            Branding
            {!isEnabled('white-labeling') && <Lock className="ml-2 h-4 w-4" />}
          </h3>
          <FormField
            control={form.control}
            name="logo"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Organization Logo</FormLabel>
                <div className="flex items-center gap-4">
                  {field.value && (
                    <div className="relative h-16 w-16 border rounded overflow-hidden bg-gray-50">
                      <img 
                        src={field.value.startsWith('http') ? field.value : `${BACKEND_URL}${field.value}`} 
                        alt="Logo" 
                        className="h-full w-full object-contain" 
                      />
                      <button
                        type="button"
                        onClick={() => field.onChange('')}
                        disabled={!isEnabled('white-labeling')}
                        className="absolute top-0 right-0 bg-red-500 text-white p-1 rounded-bl hover:bg-red-600 transition-colors disabled:opacity-50"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                     <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={uploadingLogo || !isEnabled('white-labeling')}
                        onClick={() => document.getElementById('logo-upload')?.click()}
                     >
                        {uploadingLogo ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Upload className="h-4 w-4 mr-2" />}
                        {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
                     </Button>
                     <input
                        id="logo-upload"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleLogoUpload}
                        disabled={!isEnabled('white-labeling')}
                     />
                  </div>
                </div>
                <FormDescription>
                  Upload your organization logo. It will be used in emails and forms.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <Button type="submit" disabled={loading}>
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t('save_changes')}
        </Button>
      </form>
    </Form>
  );
}

