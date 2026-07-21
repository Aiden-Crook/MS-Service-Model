'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n-context';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import { Loader2, Upload } from 'lucide-react';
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

import { Organization, Tenant } from '@/types/organization';

const ssoConfigSchema = z.object({
  isEnabled: z.boolean(),
  provider: z.string(),
  clientId: z.string().optional().or(z.literal('')),
  clientSecret: z.string().optional().or(z.literal('')),
  issuerUrl: z.string().optional().or(z.literal('')),
  authorizationUrl: z.string().optional().or(z.literal('')),
  tokenUrl: z.string().optional().or(z.literal('')),
  userInfoUrl: z.string().optional().or(z.literal('')),
});

const tenantSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  phoneNumber: zAustralianPhone.optional().or(z.literal('')),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  supportEmail: z.string().email('Invalid email address').optional().or(z.literal('')),
  customDomain: z.string().optional().or(z.literal('')),

  companyName: z.string().optional().or(z.literal('')),
  logo: z.string().optional().or(z.literal('')),
  primaryColor: z.string().optional().or(z.literal('')),
  secondaryColor: z.string().optional().or(z.literal('')),
  accentColor: z.string().optional().or(z.literal('')),
  favicon: z.string().optional().or(z.literal('')),

  ssoConfig: ssoConfigSchema
});

type TenantFormValues = z.infer<typeof tenantSchema>;

export function TenantSettings() {
  const { organization } = useAuth();
  const { t } = useI18n();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [tenantId, setTenantId] = useState<string | null>(null);

  const form = useForm<TenantFormValues>({
    resolver: zodResolver(tenantSchema),
    defaultValues: {
      name: '',
      phoneNumber: '',
      email: '',
      supportEmail: '',
      customDomain: '',
      companyName: '',
      logo: '',
      primaryColor: '',
      secondaryColor: '',
      accentColor: '',
      favicon: '',
      ssoConfig: {
        isEnabled: false,
        provider: 'oidc',
        clientId: '',
        clientSecret: '',
        issuerUrl: '',
        authorizationUrl: '',
        tokenUrl: '',
        userInfoUrl: '',
      },
    }
  });

  useEffect(() => {
    // Get tenant ID from local storage
    const storedTenantId = localStorage.getItem('currentTenantId');
    setTenantId(storedTenantId);

    if (organization?.id && storedTenantId) {
      const fetchTenant = async () => {
        try {
          const res = await api.get(`/organizations/${organization.id}/tenants/${storedTenantId}`);
          const tenant = res.data.data.tenant as Tenant;
          form.reset({
            name: tenant.name || '',
            phoneNumber: tenant.phoneNumber || '',
            email: tenant.email || '',
            supportEmail: tenant.supportEmail || '',
            customDomain: tenant.customDomain || '',
            companyName: tenant.companyName || '',
            logo: tenant.logo || '',
            primaryColor: tenant.primaryColor || '',
            secondaryColor: tenant.secondaryColor || '',
            accentColor: tenant.accentColor || '',
            favicon: tenant.favicon || '',
            ssoConfig: tenant.ssoConfig || {
              isEnabled: false,
              provider: 'oidc',
              clientId: '',
              clientSecret: '',
              issuerUrl: '',
              authorizationUrl: '',
              tokenUrl: '',
              userInfoUrl: '',
            },
          });
        } catch (error) {
          console.error('Failed to fetch tenant', error);
        }
      };
      fetchTenant();
    }
  }, [organization?.id, form]);

  const onSubmit = async (data: TenantFormValues) => {
    if (!organization?.id || !tenantId) return;

    setLoading(true);
    try {
      await api.patch(`/organizations/${organization.id}/tenants/${tenantId}`, data);
      toast({
        title: t('tenant_updated_title'),
        description: t('tenant_updated_desc'),
      });
    } catch (error) {
      toast({
        title: t('error'),
        description: t('tenant_update_failed_desc'),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) { // 5MB limit
      toast({
        title: t('error'),
        description: "Image size must be less than 5MB",
        variant: "destructive"
      });
      return;
    }

    setUploadingLogo(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', 'system');

    try {
      const res = await api.post('/integrations/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      form.setValue('logo', res.data.url, { shouldDirty: true });
      toast({
        title: t('success'),
        description: "Logo uploaded successfully"
      });
    } catch (error) {
      console.error('Upload failed:', error);
      toast({
        title: t('error'),
        description: "Failed to upload logo",
        variant: "destructive"
      });
    } finally {
      setUploadingLogo(false);
    }
  };

  if (!tenantId) return <div className="text-muted-foreground">{t('select_tenant_msg')}</div>;
  if (!organization) return <div>{t('no_org_selected')}</div>;

  const ssoEnabled = form.watch('ssoConfig.isEnabled');
  const logoUrl = form.watch('logo');

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 max-w-xl">
        <div className="space-y-4">
          <h3 className="text-lg font-medium">General Settings</h3>
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('tenant_name')}</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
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
          <FormField
            control={form.control}
            name="customDomain"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('custom_domain') || 'Custom Domain'}</FormLabel>
                <FormControl>
                  <Input {...field} placeholder="forms.acme.com" />
                </FormControl>
                <FormDescription>
                  {t('custom_domain_desc') || 'Enter your custom domain (e.g., forms.acme.com). You must create a CNAME record pointing to quokkaforms.com.'}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <Separator />

        <div className="space-y-4">
          <h3 className="text-lg font-medium">Branding</h3>
          <FormField
            control={form.control}
            name="companyName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Company Display Name</FormLabel>
                <FormControl>
                  <Input {...field} placeholder="Acme Corp" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="logo"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Logo</FormLabel>
                <div className="flex gap-2">
                  <FormControl>
                    <Input {...field} placeholder="https://example.com/logo.png" />
                  </FormControl>
                  <div className="relative">
                    <Input
                      type="file"
                      id="logo-upload"
                      className="hidden"
                      onChange={handleLogoUpload}
                      accept="image/*"
                      disabled={uploadingLogo}
                    />
                    <Label htmlFor="logo-upload" className="cursor-pointer">
                      <Button type="button" variant="outline" className="w-10 px-0" asChild disabled={uploadingLogo}>
                        <span>
                          {uploadingLogo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                        </span>
                      </Button>
                    </Label>
                  </div>
                </div>
                {logoUrl && (
                  <div className="mt-2 p-2 border rounded-md bg-muted/20 flex justify-center">
                    <img src={logoUrl} alt="Preview" className="h-12 object-contain" />
                  </div>
                )}
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="primaryColor"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Primary Color</FormLabel>
                  <div className="flex gap-2">
                    <FormControl>
                      <Input {...field} placeholder="#000000" />
                    </FormControl>
                    <div className="w-10 h-10 rounded border" style={{ backgroundColor: field.value || '#000000' }} />
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="secondaryColor"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Secondary Color</FormLabel>
                  <div className="flex gap-2">
                    <FormControl>
                      <Input {...field} placeholder="#ffffff" />
                    </FormControl>
                    <div className="w-10 h-10 rounded border" style={{ backgroundColor: field.value || '#ffffff' }} />
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <FormField
            control={form.control}
            name="accentColor"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Accent Color</FormLabel>
                <div className="flex gap-2">
                  <FormControl>
                    <Input {...field} placeholder="#3b82f6" />
                  </FormControl>
                  <div className="w-10 h-10 rounded border" style={{ backgroundColor: field.value || '#3b82f6' }} />
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="favicon"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Favicon URL</FormLabel>
                <FormControl>
                  <Input {...field} placeholder="https://example.com/favicon.ico" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <Separator />

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium">SSO Configuration</h3>
            <FormField
              control={form.control}
              name="ssoConfig.isEnabled"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center space-x-2 space-y-0">
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <FormLabel>Enable SSO</FormLabel>
                </FormItem>
              )}
            />
          </div>

          {ssoEnabled && (
            <div className="space-y-4 p-4 border rounded-lg bg-muted/20">
              <FormField
                control={form.control}
                name="ssoConfig.issuerUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Issuer URL (OIDC Discovery)</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="https://accounts.google.com" />
                    </FormControl>
                    <FormDescription>
                      The URL where /.well-known/openid-configuration can be found.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="ssoConfig.clientId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Client ID</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="ssoConfig.clientSecret"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Client Secret</FormLabel>
                      <FormControl>
                        <Input {...field} type="password" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Optional Overrides
                </Label>
              </div>

              <FormField
                control={form.control}
                name="ssoConfig.authorizationUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Authorization URL</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Override auto-discovered URL" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="ssoConfig.tokenUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Token URL</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Override auto-discovered URL" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="ssoConfig.userInfoUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>UserInfo URL</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Override auto-discovered URL" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          )}
        </div>

        <Button type="submit" disabled={loading} className="w-full">
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t('save_changes')}
        </Button>
      </form>
    </Form>
  );
}
