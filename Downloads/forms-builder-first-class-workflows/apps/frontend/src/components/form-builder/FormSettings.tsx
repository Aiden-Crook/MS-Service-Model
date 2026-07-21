'use client';

import React from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { cn } from '@/lib/utils';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { FormSettings as IFormSettings } from '@/types/form-builder';
import { useToast } from '@/components/ui/use-toast';
import { useI18n } from '@/lib/i18n-context';

import { CalendarIcon, Loader2 } from "lucide-react";
import { format } from "@/utils/date";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

// Validation Schema Factory
const getFormSettingsSchema = (t: (key: string) => string) => z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/, 'Slug must be lowercase, alphanumeric, and hyphens only').optional(),
  submissionPage: z.object({
    enabled: z.boolean().default(false),
    content: z.string().optional(),
  }),
  urlVariables: z.string().optional(),
  customCss: z.string().optional(),
  saveProgress: z.boolean().default(false),
  multiPage: z.boolean().default(false),
  enableApprovals: z.boolean().default(false),
  showProgress: z.boolean().default(false),
  hideTitle: z.boolean().default(false),
  accessControl: z.object({
    level: z.enum(['public', 'members', 'private', 'authenticated']).default('public'),
    password: z.string().optional(),
    allowedEmails: z.string().optional().refine((val) => {
      if (!val) return true;
      const emails = val.split(',').map(e => e.trim()).filter(Boolean);
      return emails.every(email => {
        // Allow wildcards
        if (email.includes('*')) return true;
        return z.string().email().safeParse(email).success;
      });
    }, t('email_validation_error')),
    maxSubmissions: z.coerce.number().optional(),
    submissionDeadline: z.string().optional(),
    requireLogin: z.boolean().default(false),
    allowedAuthTypes: z.array(z.string()).default([]),
  }).optional(),
  versioning: z.object({
    strictVersioning: z.boolean().default(false),
    publicVersionSelection: z.boolean().default(false),
  }).optional(),
});

type FormSettingsValues = z.infer<ReturnType<typeof getFormSettingsSchema>>;

interface FormSettingsProps {
  settings?: Partial<IFormSettings>;
  allowedAuthTypes?: string[];
  formSlug?: string;
  onSave: (settings: IFormSettings, allowedAuthTypes?: string[], slug?: string) => Promise<void> | void;
  onCancel: () => void;
}

export function FormSettings({ settings, allowedAuthTypes = [], formSlug, onSave, onCancel }: FormSettingsProps) {
  const { toast } = useToast();
  const { t } = useI18n();
  const [activeTab, setActiveTab] = React.useState('general');
  
  const formSettingsSchema = React.useMemo(() => getFormSettingsSchema(t), [t]);

  const form = useForm({
    resolver: zodResolver(formSettingsSchema),
    defaultValues: {
      slug: formSlug || '',
      submissionPage: {
        enabled: settings?.submissionPage?.enabled || false,
        content: settings?.submissionPage?.content || '',
      },
      urlVariables: settings?.urlVariables || '',
      customCss: settings?.customCss || '',
      saveProgress: settings?.saveProgress || false,
      multiPage: settings?.multiPage || false,
      enableApprovals: settings?.enableApprovals || false,
      showProgress: settings?.showProgress || false,
      hideTitle: settings?.hideTitle || false,
      accessControl: {
        level: (settings?.accessControl?.level as 'public' | 'members' | 'private' | 'authenticated') || 'public',
        password: settings?.accessControl?.password || '',
        allowedEmails: settings?.accessControl?.allowedEmails?.join(', ') || '',
        maxSubmissions: settings?.accessControl?.maxSubmissions,
        submissionDeadline: settings?.accessControl?.submissionDeadline || '',
        requireLogin: settings?.accessControl?.requireLogin || false,
        allowedAuthTypes: allowedAuthTypes || [],
      },
      versioning: {
        strictVersioning: settings?.versioning?.strictVersioning || false,
        publicVersionSelection: settings?.versioning?.publicVersionSelection || false,
      },
    },
  });

  // Reset form when settings change
  React.useEffect(() => {
    if (settings) {
      form.reset({
        slug: formSlug || '',
        submissionPage: {
          enabled: settings.submissionPage?.enabled || false,
          content: settings.submissionPage?.content || '',
        },
        urlVariables: settings.urlVariables || '',
        customCss: settings.customCss || '',
        saveProgress: settings.saveProgress || false,
        multiPage: settings.multiPage || false,
        enableApprovals: settings.enableApprovals || false,
        showProgress: settings.showProgress || false,
        hideTitle: settings.hideTitle || false,
        accessControl: {
          level: (settings.accessControl?.level as 'public' | 'members' | 'private' | 'authenticated') || 'public',
          password: settings.accessControl?.password || '',
          allowedEmails: settings.accessControl?.allowedEmails?.join(', ') || '',
          maxSubmissions: settings.accessControl?.maxSubmissions,
          submissionDeadline: settings.accessControl?.submissionDeadline || '',
          requireLogin: settings.accessControl?.requireLogin || false,
          allowedAuthTypes: allowedAuthTypes || [],
        },
        versioning: {
          strictVersioning: settings.versioning?.strictVersioning || false,
          publicVersionSelection: settings.versioning?.publicVersionSelection || false,
        },
      });
    }
  }, [settings, allowedAuthTypes, formSlug, form]);

  const onSubmit = async (data: FormSettingsValues) => {
    // Transform data back to IFormSettings interface
    const { accessControl, versioning, slug, ...otherData } = data;
    
    const formattedSettings: IFormSettings = {
      // Preserve existing settings first
      ...(settings as IFormSettings),
      // Overwrite with form data
      ...otherData,
      // Ensure defaults for required fields that might be missing in settings
      layout: settings?.layout || 'standard',
      allowAnonymous: settings?.allowAnonymous ?? true,
      publicAccess: settings?.publicAccess ?? true,
      submitButtonText: settings?.submitButtonText || 'Submit',
      // Explicitly handle nested objects
      accessControl: {
        level: accessControl?.level || 'public',
        password: accessControl?.password,
        maxSubmissions: accessControl?.maxSubmissions,
        submissionDeadline: accessControl?.submissionDeadline,
        requireLogin: accessControl?.requireLogin,
        allowedEmails: accessControl?.allowedEmails 
          ? accessControl.allowedEmails.split(',').map(e => e.trim()).filter(Boolean) 
          : [],
      },
      versioning: {
        strictVersioning: versioning?.strictVersioning ?? false,
        publicVersionSelection: versioning?.publicVersionSelection ?? false,
      }
    };
    
    try {
      await onSave(formattedSettings, accessControl?.allowedAuthTypes, slug);
    } catch (error: any) {
      // If there's a backend error, try to identify which tab it belongs to
      const errorMessage = error.response?.data?.error?.toLowerCase() || '';
      
      if (errorMessage.includes('slug')) {
        setActiveTab('general');
      } else if (errorMessage.includes('access') || errorMessage.includes('password') || errorMessage.includes('email')) {
        setActiveTab('access');
      } else if (errorMessage.includes('version')) {
        setActiveTab('versioning');
      }
      
      // Error handling is also done in parent component for the toast
      console.error(error);
    }
  };

  const onInvalid = (errors: any) => {
    // Find the first error and switch to its tab
    const firstErrorPath = Object.keys(errors)[0];
    if (!firstErrorPath) return;

    if (firstErrorPath.startsWith('accessControl')) {
      setActiveTab('access');
    } else if (firstErrorPath.startsWith('versioning')) {
      setActiveTab('versioning');
    } else {
      setActiveTab('general');
    }

    toast({
      title: t('validation_error_title') || 'Validation Error',
      description: t('validation_error_desc') || 'Please check the form for errors.',
      variant: 'destructive',
    });
  };

  const accessLevel = form.watch('accessControl.level');


  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="space-y-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="general">{t('tab_general')}</TabsTrigger>
            <TabsTrigger value="access">{t('tab_access')}</TabsTrigger>
            <TabsTrigger value="versioning">{t('tab_versions')}</TabsTrigger>
          </TabsList>

          {/* General Settings */}
          <TabsContent value="general" className="space-y-4 mt-4 h-[400px] overflow-y-auto pr-2">
            <FormField
              control={form.control}
              name="slug"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Form Slug (URL)</FormLabel>
                  <FormControl>
                    <Input placeholder="my-custom-form-url" {...field} />
                  </FormControl>
                  <FormDescription>
                    Unique identifier for your form URL. Leave empty to auto-generate from ID.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="enableApprovals"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                  <div className="space-y-0.5">
                    <FormLabel>{t('enable_approvals_label')}</FormLabel>
                    <FormDescription>{t('enable_approvals_desc')}</FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="saveProgress"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                  <div className="space-y-0.5">
                    <FormLabel>{t('save_progress_label')}</FormLabel>
                    <FormDescription>{t('save_progress_desc')}</FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="hideTitle"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                  <div className="space-y-0.5">
                    <FormLabel>{t('hide_title_label')}</FormLabel>
                    <FormDescription>{t('hide_title_desc')}</FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />
          </TabsContent>

          {/* Versioning Settings */}
          <TabsContent value="versioning" className="space-y-4 mt-4 h-[400px] overflow-y-auto pr-2">
             <FormField
              control={form.control}
              name="versioning.strictVersioning"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                  <div className="space-y-0.5">
                    <FormLabel>{t('strict_versioning_label')}</FormLabel>
                    <FormDescription>{t('strict_versioning_desc')}</FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="versioning.publicVersionSelection"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                  <div className="space-y-0.5">
                    <FormLabel>{t('public_version_selection_label')}</FormLabel>
                    <FormDescription>{t('public_version_selection_desc')}</FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />
          </TabsContent>



          {/* Access Control Settings */}
          <TabsContent value="access" className="space-y-4 mt-4 h-[400px] overflow-y-auto pr-2">
            <FormField
              control={form.control}
              name="accessControl.level"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('access_level_label')}</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={t('access_level_placeholder')} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="public">{t('access_level_public')}</SelectItem>
                      <SelectItem value="authenticated">{t('access_level_authenticated')}</SelectItem>
                      <SelectItem value="members">{t('access_level_members')}</SelectItem>
                      <SelectItem value="private">{t('access_level_private')}</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {accessLevel === 'members' && (
              <FormField
                control={form.control}
                name="accessControl.allowedAuthTypes"
                render={() => (
                  <FormItem>
                    <div className="mb-4">
                      <FormLabel className="text-base">{t('auth_methods_label')}</FormLabel>
                      <FormDescription>{t('auth_methods_desc')}</FormDescription>
                    </div>
                    {['postgres', 'oauth', 'session'].map((item) => (
                      <FormField
                        key={item}
                        control={form.control}
                        name="accessControl.allowedAuthTypes"
                        render={({ field }) => {
                          return (
                            <FormItem
                              key={item}
                              className="flex flex-row items-start space-x-3 space-y-0"
                            >
                              <FormControl>
                                <input
                                  type="checkbox"
                                  checked={field.value?.includes(item)}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    return checked
                                      ? field.onChange([...(field.value || []), item])
                                      : field.onChange(
                                          field.value?.filter(
                                            (value) => value !== item
                                          )
                                        )
                                  }}
                                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                />
                              </FormControl>
                              <FormLabel className="font-normal">
                                {item === 'postgres' && t('auth_postgres')}
                                {item === 'oauth' && t('auth_oauth')}
                                {item === 'session' && t('auth_session')}
                              </FormLabel>
                            </FormItem>
                          )
                        }}
                      />
                    ))}
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {accessLevel === 'private' && (
              <FormField
                control={form.control}
                name="accessControl.password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('form_password_label')}</FormLabel>
                    <FormControl>
                      <Input type="password" placeholder={t('form_password_placeholder')} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="accessControl.allowedEmails"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('allowed_emails_label')}</FormLabel>
                  <FormControl>
                    <Textarea placeholder={t('allowed_emails_placeholder')} {...field} />
                  </FormControl>
                  <FormDescription>{t('allowed_emails_desc')}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="accessControl.maxSubmissions"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('max_submissions_label')}</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        min="1" 
                        {...field} 
                        value={(field.value as number | string) ?? ''} 
                        onChange={(e) => field.onChange(e.target.value)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="accessControl.submissionDeadline"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>{t('deadline_label')}</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant={"outline"}
                            className={cn(
                              "w-full pl-3 text-left font-normal",
                              !field.value && "text-muted-foreground"
                            )}
                          >
                            {field.value ? (
                              format(new Date(field.value), "PPP")
                            ) : (
                              <span>{t('pick_date')}</span>
                            )}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value ? new Date(field.value) : undefined}
                          onSelect={(date) => field.onChange(date ? date.toISOString() : '')}
                          disabled={(date) =>
                            date < new Date(new Date().setHours(0, 0, 0, 0))
                          }
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </TabsContent>


        </Tabs>

        <div className="flex justify-end space-x-2 pt-4 border-t">
          <Button type="button" variant="outline" onClick={onCancel} disabled={form.formState.isSubmitting}>
            {t('cancel')}
          </Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t('saving')}
              </>
            ) : (
              t('save')
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
