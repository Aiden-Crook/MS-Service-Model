import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { integrationService, Integration } from '@/services/integration.service';
import { useI18n } from '@/lib/i18n-context';
import {
  Database, Globe, CreditCard, MessageSquare, Users, FileText, Upload,
  Server, ArrowLeft, Check, Loader2, Search, LayoutGrid, ChevronRight, Copy, Mail, Lock, Sparkles
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useFeatures } from '@/hooks/useFeatures';

// --- Types & Constants ---

const INTEGRATION_CATEGORIES = [
  { id: 'crm', key: 'crm_sales' },
  { id: 'database', key: 'databases' },
  { id: 'communication', key: 'communication' },
  { id: 'productivity', key: 'productivity' },
  { id: 'api', key: 'api_dev' },
  { id: 'payment', key: 'payments' },
  { id: 'ai', key: 'ai' },
];

const INTEGRATION_TYPES = [
  // Email
  { id: 'smtp', name: 'SMTP Email', icon: Mail, category: 'communication', description: 'Send emails via SMTP' },
  { id: 'gmail', name: 'Gmail', icon: Mail, category: 'communication', description: 'Send emails via Gmail API' },
  { id: 'microsoft', name: 'Microsoft 365', icon: Mail, category: 'communication', description: 'Send emails via Microsoft Graph' },
  // CRM
  { id: 'salesforce', name: 'Salesforce', icon: Users, category: 'crm', description: 'Connect to Salesforce CRM' },
  { id: 'dynamics', name: 'Dynamics 365', icon: Users, category: 'crm', description: 'Connect to Microsoft Dynamics' },
  { id: 'hubspot', name: 'HubSpot', icon: Users, category: 'crm', description: 'Connect to HubSpot CRM' },
  // Database
  { id: 'postgres', name: 'PostgreSQL', icon: Database, category: 'database', description: 'Connect to PostgreSQL database' },
  { id: 'mysql', name: 'MySQL', icon: Database, category: 'database', description: 'Connect to MySQL database' },
  { id: 'mssql', name: 'SQL Server', icon: Database, category: 'database', description: 'Connect to SQL Server' },
  { id: 'supabase', name: 'Supabase', icon: Database, category: 'database', description: 'Connect to Supabase Project' },
  // Communication
  { id: 'slack', name: 'Slack', icon: MessageSquare, category: 'communication', description: 'Send notifications to Slack' },
  { id: 'discord', name: 'Discord', icon: MessageSquare, category: 'communication', description: 'Send notifications to Discord' },
  { id: 'teams', name: 'MS Teams', icon: MessageSquare, category: 'communication', description: 'Send notifications to Teams' },
  { id: 'twilio', name: 'Twilio', icon: MessageSquare, category: 'communication', description: 'SMS and Voice calls' },
  { id: 'telegram', name: 'Telegram', icon: MessageSquare, category: 'communication', description: 'Send notifications to Telegram' },
  { id: 'whatsapp', name: 'WhatsApp', icon: MessageSquare, category: 'communication', description: 'Send notifications to WhatsApp' },
  // Productivity
  { id: 'google_sheets', name: 'Google Sheets', icon: FileText, category: 'productivity', description: 'Read/Write Google Sheets' },
  { id: 'airtable', name: 'Airtable', icon: FileText, category: 'productivity', description: 'Connect to Airtable Base' },
  { id: 'ftp_upload', name: 'FTP', icon: Upload, category: 'productivity', description: 'Transfer files via FTP' },
  { id: 'sftp_upload', name: 'SFTP', icon: Lock, category: 'productivity', description: 'Secure file transfer via SFTP' },
  // API
  { id: 'rest_api', name: 'REST API', icon: Globe, category: 'api', description: 'Generic REST API connection' },
  { id: 'graphql', name: 'GraphQL', icon: Globe, category: 'api', description: 'GraphQL API connection' },
  // Payment
  { id: 'stripe', name: 'Stripe', icon: CreditCard, category: 'payment', description: 'Process payments with Stripe' },
  // Files
  { id: 'csv', name: 'CSV File', icon: FileText, category: 'database', description: 'Import data from CSV file' },
  // Webhook
  { id: 'webhook', name: 'Generic Webhook', icon: Globe, category: 'api', description: 'Send form data to any URL' },
  // AI / LLM
  { id: 'openai', name: 'OpenAI', icon: Sparkles, category: 'ai', description: 'Use GPT models in your workflows' },
  { id: 'anthropic', name: 'Anthropic (Claude)', icon: Sparkles, category: 'ai', description: 'Use Claude models in your workflows' },
  { id: 'ollama', name: 'Ollama', icon: Sparkles, category: 'ai', description: 'Use a self-hosted local model' },
];

const formSchema = z.object({
  name: z.string().min(2, "Name is required"), // Will override message in UI
  type: z.string(),
  config: z.record(z.string(), z.any())
});

type FormData = z.infer<typeof formSchema>;

interface IntegrationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData?: Integration | null;
  onSuccess: () => void;
  defaultType?: string;
}

/**
 * Dialog component for creating and editing integrations.
 * Supports OAuth flows for Salesforce, Google, and Microsoft, plus manual configuration for various service types.
 * @param open - Controls dialog visibility
 * @param onOpenChange - Callback when dialog open state changes
 * @param initialData - Optional existing integration data for editing
 * @param onSuccess - Callback when integration is successfully saved
 * @param defaultType - Default integration type to pre-select
 */
export function IntegrationDialog({ open, onOpenChange, initialData, onSuccess, defaultType = 'salesforce' }: IntegrationDialogProps) {
  const { toast } = useToast();
  const { t } = useI18n();
  const { isEnabled, logUsage } = useFeatures();
  const [step, setStep] = useState(1);
  const [isTesting, setIsTesting] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      type: defaultType,
      config: {}
    }
  });

  const { register, handleSubmit, watch, setValue, reset, formState: { errors, isSubmitting } } = form;
  const currentType = watch('type');
  const currentConfig = watch('config');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const authCleanupRef = React.useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      if (authCleanupRef.current) {
        authCleanupRef.current();
        authCleanupRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (open) {
      if (initialData) {
        setStep(2);
        reset({
          name: initialData.name,
          type: initialData.type,
          config: typeof initialData.config === 'string' ? JSON.parse(initialData.config) : initialData.config
        });
      } else {
        setStep(1);
        reset({
          name: '',
          type: defaultType,
          config: {}
        });
        setSearchTerm('');
        setSelectedCategory('all');
      }
    }
  }, [open, initialData, defaultType, reset]);

  const handleSalesforceAuth = async () => {
    const config = form.getValues('config');
    if (!config.clientId || !config.clientSecret) {
      toast({ title: t('error'), description: t('client_id_secret_required') || "Client ID and Secret are required", variant: "destructive" });
      return;
    }

    setIsAuthenticating(true);
    try {
      const redirectUri = `${window.location.origin}/admin/integrations/salesforce/callback`;
      const env = config.environment || 'production';
      const state = Math.random().toString(36).substring(7);
      
      // Get Auth URL from backend
      const { url } = await integrationService.getSalesforceAuthUrl(env, config.clientId, redirectUri, state);
      
      // Open popup
      const width = 600;
      const height = 700;
      const left = window.screen.width / 2 - width / 2;
      const top = window.screen.height / 2 - height / 2;
      const popup = window.open(url, 'SalesforceAuth', `width=${width},height=${height},top=${top},left=${left}`);

      const handleMessage = async (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        if (event.data.type === 'SALESFORCE_OAUTH_CALLBACK') {
          // Verify state if returned
          if (event.data.state && event.data.state !== state) {
             console.warn('State mismatch in Salesforce callback');
             // We could block here, but for now just warn as legacy flows might not have state
          }

          cleanup();
          
          if (event.data.error) {
             toast({ title: t('error'), description: event.data.error, variant: "destructive" });
             setIsAuthenticating(false);
             return;
          }

          if (event.data.code) {
             try {
               const tokenData = await integrationService.exchangeSalesforceCode(
                 event.data.code,
                 env,
                 config.clientId,
                 config.clientSecret,
                 redirectUri
               );
               
               // Update form with tokens
               if (!tokenData.refresh_token) {
                  toast({ 
                    title: t('warning') || 'Warning', 
                    description: "No refresh token received. Ensure your Salesforce App has 'Perform requests on your behalf at any time' scope.", 
                    variant: "destructive" 
                  });
               } else {
                  toast({ title: t('success'), description: t('salesforce_connected') || "Successfully connected to Salesforce" });
               }

               setValue('config.refresh_token', tokenData.refresh_token);
               setValue('config.access_token', tokenData.access_token);
               setValue('config.instanceUrl', tokenData.instance_url);
             } catch (err: any) {
               toast({ title: t('error'), description: t('auth_exchange_failed') || "Failed to exchange authentication code", variant: "destructive" });
             } finally {
               setIsAuthenticating(false);
             }
          }
        }
      };

      const cleanup = () => {
        window.removeEventListener('message', handleMessage);
        if (timer) clearInterval(timer);
      };

      window.addEventListener('message', handleMessage);

      // Poll to check if popup closed without messaging
      const timer = setInterval(() => {
        if (popup?.closed) {
          cleanup();
          setIsAuthenticating(false);
        }
      }, 1000);

      authCleanupRef.current = cleanup;

    } catch (error) {
      console.error(error);
      setIsAuthenticating(false);
      toast({ title: t('error'), description: t('auth_init_failed') || "Failed to initiate authentication", variant: "destructive" });
    }
  };

  const handleGoogleAuth = async () => {
    setIsAuthenticating(true);
    try {
      const config = form.getValues('config');
      const redirectUri = `${window.location.origin}/admin/integrations/google/callback`;
      const state = Math.random().toString(36).substring(7);
      
      const { url } = await integrationService.getGoogleAuthUrl(config.clientId || '', redirectUri, state);
      
      const width = 600;
      const height = 700;
      const left = window.screen.width / 2 - width / 2;
      const top = window.screen.height / 2 - height / 2;
      const popup = window.open(url, 'GoogleAuth', `width=${width},height=${height},top=${top},left=${left}`);

      const handleMessage = async (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        if (event.data.type === 'GOOGLE_OAUTH_CALLBACK') {
          cleanup();
          
          if (event.data.error) {
             toast({ title: t('error'), description: event.data.error, variant: "destructive" });
             setIsAuthenticating(false);
             return;
          }

          if (event.data.code) {
             try {
               const tokenData = await integrationService.exchangeGoogleCode(
                 event.data.code,
                 config.clientId || '',
                 config.clientSecret || '',
                 redirectUri
               );
               
               toast({ title: t('success'), description: "Successfully connected to Gmail" });

               setValue('config.refresh_token', tokenData.refresh_token);
               setValue('config.access_token', tokenData.access_token);
               setValue('config.fromEmail', tokenData.email || config.fromEmail); // Assuming tokenData might have email or we fetch it later
             } catch (err: any) {
               toast({ title: t('error'), description: "Failed to exchange authentication code", variant: "destructive" });
             } finally {
               setIsAuthenticating(false);
             }
          }
        }
      };

      const cleanup = () => {
        window.removeEventListener('message', handleMessage);
        if (timer) clearInterval(timer);
      };

      window.addEventListener('message', handleMessage);

      const timer = setInterval(() => {
        if (popup?.closed) {
          cleanup();
          setIsAuthenticating(false);
        }
      }, 1000);

      authCleanupRef.current = cleanup;

    } catch (error: any) {
      console.error(error);
      setIsAuthenticating(false);
      let errorMessage = error.response?.data?.error || error.message || t('auth_init_failed') || "Failed to initiate authentication";
      
      if (errorMessage.includes('Google Client ID is not configured')) {
        errorMessage = "System default app is not configured. Please provide your own Custom App credentials below.";
      }
      
      toast({ title: t('error'), description: errorMessage, variant: "destructive" });
    }
  };

  const handleMicrosoftAuth = async () => {
    setIsAuthenticating(true);
    try {
      const config = form.getValues('config');
      const redirectUri = `${window.location.origin}/admin/integrations/microsoft/callback`;
      const state = Math.random().toString(36).substring(7);
      
      const { url } = await integrationService.getMicrosoftAuthUrl(config.clientId || '', redirectUri, state, config.tenantId || 'common');
      
      const width = 600;
      const height = 700;
      const left = window.screen.width / 2 - width / 2;
      const top = window.screen.height / 2 - height / 2;
      const popup = window.open(url, 'MicrosoftAuth', `width=${width},height=${height},top=${top},left=${left}`);

      const handleMessage = async (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        if (event.data.type === 'MICROSOFT_OAUTH_CALLBACK') {
          cleanup();
          
          if (event.data.error) {
             toast({ title: t('error'), description: event.data.error, variant: "destructive" });
             setIsAuthenticating(false);
             return;
          }

          if (event.data.code) {
             try {
               const tokenData = await integrationService.exchangeMicrosoftCode(
                 event.data.code,
                 config.clientId || '',
                 config.clientSecret || '',
                 redirectUri,
                 config.tenantId || 'common'
               );
               
               toast({ title: t('success'), description: "Successfully connected to Microsoft 365" });

               setValue('config.refresh_token', tokenData.refresh_token);
               setValue('config.access_token', tokenData.access_token);
             } catch (err: any) {
               toast({ title: t('error'), description: "Failed to exchange authentication code", variant: "destructive" });
             } finally {
               setIsAuthenticating(false);
             }
          }
        }
      };

      const cleanup = () => {
        window.removeEventListener('message', handleMessage);
        if (timer) clearInterval(timer);
      };

      window.addEventListener('message', handleMessage);

      const timer = setInterval(() => {
        if (popup?.closed) {
          cleanup();
          setIsAuthenticating(false);
        }
      }, 1000);

      authCleanupRef.current = cleanup;

    } catch (error: any) {
      console.error(error);
      setIsAuthenticating(false);
      let errorMessage = error.response?.data?.error || error.message || "Failed to initiate Microsoft authentication";

      if (errorMessage.includes('Microsoft Client ID is not configured')) {
        errorMessage = "System default app is not configured. Please provide your own Custom App credentials below.";
      }

      toast({ title: t('error'), description: errorMessage, variant: "destructive" });
    }
  };

  const handleTypeSelect = (typeId: string) => {
    setValue('type', typeId);
    // Set default name based on type
    const typeName = INTEGRATION_TYPES.find(t => t.id === typeId)?.name;
    setValue('name', `My ${typeName}`);
    setStep(2);
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    try {
      const values = form.getValues();
      const testConfig = { ...values.config };
      if (initialData?.id) {
        (testConfig as any).integrationId = initialData.id;
      }
      
      console.log('Testing connection with values:', { type: values.type, configKeys: Object.keys(testConfig || {}) });
      const result = await integrationService.testConnection({ type: values.type, config: testConfig });
      if (result.success) {
        toast({ title: t('success'), description: result.message || t('connection_successful') });
      } else {
        toast({ 
          title: t('connection_failed'), 
          description: result.message || t('failed_connect'), 
          variant: "destructive" 
        });
      }
    } catch (error: any) {
      toast({ 
        title: t('error'), 
        description: error.response?.data?.message || t('test_connection_error'), 
        variant: "destructive" 
      });
    } finally {
      setIsTesting(false);
    }
  };

  const onSubmit = async (data: FormData) => {
    try {
      if (initialData) {
        await integrationService.updateIntegration(initialData.id, {
          name: data.name,
          config: data.config,
        });
        logUsage('api-access', 'update_integration', { type: data.type, id: initialData.id });
        toast({ title: t('success'), description: t('integration_updated') });
      } else {
        await integrationService.createIntegration({
          type: data.type,
          name: data.name,
          config: data.config,
        });
        
        // Log based on type
        if (data.type === 'webhook') {
          logUsage('webhooks', 'create_webhook');
        } else if (data.type === 'rest_api' || data.type === 'graphql') {
          logUsage('api-access', 'create_api_connection');
        } else {
          logUsage('api-access', 'create_integration', { type: data.type });
        }
        
        toast({ title: t('success'), description: t('integration_created') });
      }
      onSuccess();
      onOpenChange(false);
    } catch (error) {
      toast({
        title: t('error'),
        description: t('failed_save_integration'),
        variant: "destructive",
      });
    }
  };

  const filteredTypes = INTEGRATION_TYPES.filter(type => {
    const matchesSearch = type.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         type.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || type.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const isTypeLocked = (typeId: string) => {
    if (typeId === 'webhook') return !isEnabled('webhooks');
    if (typeId === 'rest_api' || typeId === 'graphql') return !isEnabled('api-access');
    if (typeId === 'stripe') return !isEnabled('payment-integration');
    return false;
  };

  const handleSelectType = (typeId: string) => {
    if (isTypeLocked(typeId)) {
      toast({
        title: t('premium_feature') || "Premium Feature",
        description: t('feature_not_available_plan') || "This integration is not available on your current plan.",
        variant: "destructive"
      });
      return;
    }
    handleTypeSelect(typeId);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className={cn(
        "max-w-[900px] p-0 gap-0 overflow-hidden flex flex-col h-full"
      )}>
        {step === 1 ? (
          <div className="flex flex-col h-full overflow-hidden">
            <SheetHeader className="p-6 border-b bg-muted/20 shrink-0">
              <SheetTitle>{t('add_integration')}</SheetTitle>
              <SheetDescription>{t('select_service')}</SheetDescription>
              <div className="flex items-center space-x-4 mt-4">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder={t('search_integrations')}
                    className="pl-9 rounded-none bg-background"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                  <SelectTrigger className="w-[180px] rounded-none">
                    <SelectValue placeholder={t('category')} />
                  </SelectTrigger>
                  <SelectContent className="rounded-none">
                    <SelectItem value="all">{t('all_categories')}</SelectItem>
                    {INTEGRATION_CATEGORIES.map(c => (
                      <SelectItem key={c.id} value={c.id}>{t(c.key)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </SheetHeader>
            <ScrollArea className="flex-1 p-0 min-h-0">
              <div className="flex flex-col divide-y">
                {filteredTypes.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => handleSelectType(t.id)}
                    className={cn(
                      "flex items-center w-full p-4 hover:bg-accent/50 transition-all text-left group bg-card relative",
                      isTypeLocked(t.id) && "opacity-60 cursor-not-allowed"
                    )}
                  >
                    <div className="bg-primary/5 p-2 mr-4 group-hover:bg-primary/10 transition-colors">
                      <t.icon className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center">
                        <h3 className="font-semibold text-sm">{t.name}</h3>
                        {isTypeLocked(t.id) && <Lock className="ml-2 h-3 w-3 text-muted-foreground" />}
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-1">{t.description}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground/50 group-hover:text-primary transition-colors" />
                  </button>
                ))}
              </div>
              {filteredTypes.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  {t('no_integrations_match')}
                </div>
              )}
            </ScrollArea>
          </div>
        ) : (
          <div className="flex flex-col h-full overflow-hidden">
            <SheetHeader className="p-6 border-b bg-muted/20 shrink-0">
              <div className="flex items-center space-x-2">
                {!initialData && (
                  <Button variant="ghost" size="icon" className="h-8 w-8 -ml-2 rounded-none" onClick={() => setStep(1)}>
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                )}
                <div>
                  <SheetTitle>{initialData ? t('edit_integration') : `${t('configure')} ${INTEGRATION_TYPES.find(t => t.id === currentType)?.name}`}</SheetTitle>
                  <SheetDescription>
                    {t('enter_details')}
                  </SheetDescription>
                </div>
              </div>
            </SheetHeader>
            
            <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto p-6">
                <div className="space-y-6 flex flex-col min-h-full">
                  <div className="space-y-2">
                    <Label>{t('integration_name')}</Label>
                    <Input {...register('name')} placeholder="My Integration" className="rounded-none" />
                    {errors.name && <p className="text-xs text-red-500">{t('name_required')}</p>}
                  </div>

                  <div className="space-y-4 border p-4 bg-muted/10 flex-1 flex flex-col">
                    <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wider mb-2">{t('configuration')}</h4>
                    <div className="flex-1">
                      {renderConfigFields(currentType, register, watch, setValue, t, handleSalesforceAuth, isAuthenticating, handleGoogleAuth, handleMicrosoftAuth)}
                    </div>
                  </div>
                </div>
              </div>

              <SheetFooter className="p-6 border-t bg-muted/20 gap-2 sm:gap-0 shrink-0 mt-auto">
                <div className="flex items-center mr-auto">
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={handleTestConnection} 
                    disabled={isTesting}
                    className="rounded-none"
                  >
                    {isTesting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Check className="h-4 w-4 mr-2" />}
                    {t('test_connection')}
                  </Button>
                </div>
                <Button variant="outline" type="button" onClick={() => onOpenChange(false)} className="rounded-none mr-2">{t('cancel')}</Button>
                <Button type="submit" disabled={isSubmitting} className="rounded-none">
                  {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  {initialData ? t('update_integration') : t('create_integration')}
                </Button>
              </SheetFooter>
            </form>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function renderConfigFields(type: string, register: any, watch: any, setValue: any, t: any, onAuthSalesforce?: () => void, isAuthenticating?: boolean, onAuthGoogle?: () => void, onAuthMicrosoft?: () => void) {
  const config = watch('config');
  // Helper for simple inputs
  const ConfigInput = ({ name, label, type = "text", placeholder = "", description = "", multiline = false }: any) => (
    <div className="space-y-1">
      <Label>{label}</Label>
      {multiline ? (
        <Textarea 
          placeholder={placeholder} 
          {...register(`config.${name}`)} 
          className="rounded-none font-mono text-xs min-h-[100px]"
        />
      ) : (
        <Input 
          type={type} 
          placeholder={placeholder} 
          {...register(`config.${name}`)} 
          className="rounded-none"
        />
      )}
      {description && <p className="text-xs text-muted-foreground">{description}</p>}
    </div>
  );

  switch (type) {
    case 'smtp':
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2"><ConfigInput name="host" label={t('host')} placeholder="smtp.example.com" /></div>
            <div><ConfigInput name="port" label={t('port')} placeholder="587" /></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <ConfigInput name="username" label={t('username')} />
            <ConfigInput name="password" label={t('password')} type="password" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <ConfigInput name="fromEmail" label={t('from_email')} placeholder="noreply@example.com" />
            <ConfigInput name="fromName" label={t('from_name')} placeholder="My App" />
          </div>
          <div className="flex items-center space-x-2">
            <input 
              type="checkbox" 
              id="secure" 
              {...register('config.secure')}
              className="rounded-none border-gray-300"
            />
            <Label htmlFor="secure" className="mb-0">{t('secure_connection_ssl')}</Label>
          </div>
        </div>
      );
    case 'gmail':
      return (
        <div className="space-y-4">
          <div className="bg-blue-50 p-3 border border-blue-100 rounded-sm text-sm text-blue-800 space-y-2">
            <p className="font-medium flex items-center">
              <Mail className="h-4 w-4 mr-2" />
              Connect Gmail
            </p>
            <p className="text-xs text-blue-700">
              You can connect your Gmail account directly. To use your own Google Cloud App (recommended for production), fill in the Client ID and Secret below.
            </p>
          </div>
          
          {config?.refresh_token ? (
             <div className="flex items-center text-green-600 bg-green-50 p-2 rounded border border-green-200">
               <Check className="h-4 w-4 mr-2" />
               Connected to Gmail {config.fromEmail ? `(${config.fromEmail})` : ''}
               <Button 
                 variant="link" 
                 size="sm" 
                 className="ml-auto text-red-500 h-auto p-0"
                 type="button"
                 onClick={() => {
                   setValue('config.refresh_token', undefined);
                   setValue('config.access_token', undefined);
                 }}
               >
                 Disconnect
               </Button>
             </div>
          ) : (
             <Button 
               type="button" 
               onClick={onAuthGoogle} 
               disabled={isAuthenticating}
               className="w-full bg-red-600 hover:bg-red-700 text-white rounded-none"
             >
               {isAuthenticating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Mail className="h-4 w-4 mr-2" />}
               Connect with Google
             </Button>
          )}

          <div className="space-y-4 pt-4 border-t">
            <div className="flex items-center justify-between">
                <Label className="text-base">Custom App Configuration</Label>
                <span className="text-xs text-muted-foreground">Optional</span>
            </div>
            
            <div className="bg-muted/30 p-4 rounded-sm space-y-4 border">
                <div className="text-xs text-muted-foreground space-y-2">
                    <p className="font-medium text-foreground">How to get these credentials:</p>
                    <ol className="list-decimal pl-4 space-y-1">
                        <li>Go to <a href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer" className="text-primary underline">Google Cloud Console</a>.</li>
                        <li>Create a project and enable the <strong>Gmail API</strong>.</li>
                        <li>Go to <strong>Credentials</strong> → Create Credentials → <strong>OAuth Client ID</strong>.</li>
                        <li>Add this Redirect URI: <code className="bg-muted px-1 py-0.5 rounded">{window.location.origin}/admin/integrations/google/callback</code></li>
                    </ol>
                </div>

                <ConfigInput name="clientId" label={t('client_id')} placeholder="apps.googleusercontent.com" />
                <ConfigInput name="clientSecret" label={t('client_secret')} type="password" />
                <ConfigInput name="fromEmail" label={t('from_email')} placeholder="me@gmail.com" description="Optional: Will be auto-filled after connection" />
            </div>
          </div>
        </div>
      );
    case 'microsoft':
      return (
        <div className="space-y-4">
          <div className="bg-blue-50 p-3 border border-blue-100 rounded-sm text-sm text-blue-800 space-y-2">
            <p className="font-medium flex items-center">
              <Mail className="h-4 w-4 mr-2" />
              Connect Microsoft 365
            </p>
            <p className="text-xs text-blue-700">
              Connect your Microsoft work or school account. To use your own Azure App Registration (recommended for production), fill in the details below.
            </p>
          </div>

          {config?.refresh_token ? (
             <div className="flex items-center text-green-600 bg-green-50 p-2 rounded border border-green-200">
               <Check className="h-4 w-4 mr-2" />
               Connected to Microsoft 365
               <Button 
                 variant="link" 
                 size="sm" 
                 className="ml-auto text-red-500 h-auto p-0"
                 type="button"
                 onClick={() => {
                   setValue('config.refresh_token', undefined);
                   setValue('config.access_token', undefined);
                 }}
               >
                 Disconnect
               </Button>
             </div>
          ) : (
             <Button 
               type="button" 
               onClick={onAuthMicrosoft} 
               disabled={isAuthenticating}
               className="w-full bg-[#0078D4] hover:bg-[#006cbd] text-white rounded-none"
             >
               {isAuthenticating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Mail className="h-4 w-4 mr-2" />}
               Connect with Microsoft
             </Button>
          )}

          <div className="space-y-4 pt-4 border-t">
            <div className="flex items-center justify-between">
                <Label className="text-base">Custom App Configuration</Label>
                <span className="text-xs text-muted-foreground">Optional</span>
            </div>
            
            <div className="bg-muted/30 p-4 rounded-sm space-y-4 border">
                <div className="text-xs text-muted-foreground space-y-2">
                    <p className="font-medium text-foreground">How to get these credentials:</p>
                    <ol className="list-decimal pl-4 space-y-1">
                        <li>Go to <a href="https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade" target="_blank" rel="noopener noreferrer" className="text-primary underline">Azure App Registrations</a>.</li>
                        <li>Create a <strong>New Registration</strong> (Web Platform).</li>
                        <li>Add this Redirect URI: <code className="bg-muted px-1 py-0.5 rounded">{window.location.origin}/admin/integrations/microsoft/callback</code></li>
                        <li>Create a <strong>Client Secret</strong> in "Certificates & secrets".</li>
                        <li>Add API Permissions: <strong>Mail.Send</strong>, <strong>User.Read</strong>, <strong>offline_access</strong>.</li>
                    </ol>
                </div>

                <ConfigInput name="tenantId" label={t('tenant_id')} placeholder="common" description="Default: common (or use your Tenant ID)" />
                <ConfigInput name="clientId" label={t('client_id')} placeholder="Application (client) ID" />
                <ConfigInput name="clientSecret" label={t('client_secret')} type="password" />
                <ConfigInput name="fromEmail" label={t('from_email')} placeholder="me@outlook.com" description="Optional: Will be auto-filled after connection" />
            </div>
          </div>
        </div>
      );
    case 'salesforce':
      const isSandbox = config?.environment === 'sandbox';
      const redirectUri = typeof window !== 'undefined' ? `${window.location.origin}/admin/integrations/salesforce/callback` : '';

      return (
        <div className="space-y-4">
          <div className="bg-blue-50 p-3 border border-blue-100 rounded-sm text-sm text-blue-800 space-y-2">
            <p className="font-medium flex items-center">
              <Search className="h-4 w-4 mr-2" />
              How to connect Salesforce?
            </p>
            <ol className="list-decimal pl-5 space-y-1 text-xs text-blue-700">
              <li>Log in to Salesforce Setup.</li>
              <li>Go to <strong>App Manager</strong> and create a <strong>New Connected App</strong>.</li>
              <li>Enable OAuth Settings and add <strong>"Perform requests on your behalf at any time (refresh_token, offline_access)"</strong> scope.</li>
              <li>Add the <strong>Callback URL</strong> provided below.</li>
              <li>Save and wait 2-10 minutes for changes to propagate.</li>
              <li>Copy the <strong>Consumer Key</strong> (Client ID) and <strong>Consumer Secret</strong>.</li>
            </ol>
          </div>

          <div className="space-y-1">
             <Label>Environment</Label>
             <Select 
               value={config?.environment || 'production'} 
               onValueChange={(val) => setValue('config.environment', val)}
             >
               <SelectTrigger className="rounded-none"><SelectValue /></SelectTrigger>
               <SelectContent className="rounded-none">
                 <SelectItem value="production">Production</SelectItem>
                 <SelectItem value="sandbox">Sandbox</SelectItem>
               </SelectContent>
             </Select>
          </div>

          <div className="space-y-1">
            <Label>Callback URL (Redirect URI)</Label>
            <div className="flex items-center space-x-2">
              <Input 
                value={redirectUri} 
                readOnly 
                className="bg-muted font-mono text-xs rounded-none" 
              />
              <Button
                size="icon"
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(redirectUri);
                  // We don't have easy access to toast here as it is passed via t prop or we need to use hook
                  // But we can assume user will see it copied. 
                  // Actually we can use a simple alert or just rely on it being copied.
                }}
                type="button"
                className="rounded-none shrink-0"
                title="Copy to clipboard"
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Add this to your OAuth application settings.
            </p>
          </div>

          <ConfigInput name="clientId" label={t('client_id')} description="Consumer Key" />
          <ConfigInput name="clientSecret" label={t('client_secret')} type="password" description="Consumer Secret" />

          <div className="pt-2">
            {config?.refresh_token ? (
               <div className="flex items-center text-green-600 bg-green-50 p-2 rounded border border-green-200">
                 <Check className="h-4 w-4 mr-2" />
                 Connected to Salesforce ({config.instanceUrl})
                 <Button 
                   variant="link" 
                   size="sm" 
                   className="ml-auto text-red-500 h-auto p-0"
                   type="button"
                   onClick={() => {
                     setValue('config.refresh_token', undefined);
                     setValue('config.access_token', undefined);
                     setValue('config.instanceUrl', undefined);
                   }}
                 >
                   Disconnect
                 </Button>
               </div>
            ) : (
               <Button 
                 type="button" 
                 onClick={onAuthSalesforce} 
                 disabled={isAuthenticating || !config?.clientId || !config?.clientSecret}
                 className="w-full bg-[#00A1E0] hover:bg-[#0081B3] text-white rounded-none"
               >
                 {isAuthenticating ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Users className="h-4 w-4 mr-2" />}
                 Connect with Salesforce
               </Button>
            )}
          </div>
        </div>
      );
    case 'dynamics':
      return (
        <div className="space-y-4">
          <ConfigInput name="resourceUrl" label={t('resource_url')} placeholder="https://org.crm.dynamics.com" />
          <ConfigInput name="tenantId" label={t('tenant_id')} />
          <ConfigInput name="clientId" label={t('client_id')} />
          <ConfigInput name="clientSecret" label={t('client_secret')} type="password" />
        </div>
      );
    case 'rest_api':
    case 'webhook':
      return (
        <div className="space-y-4">
          <ConfigInput name="baseUrl" label={t('target_url')} placeholder="https://api.example.com/webhook" description={type === 'webhook' ? "The URL where form data will be sent" : "Base API URL"} />
          <div className="space-y-1">
            <Label>{t('auth_type')}</Label>
            <Select 
              value={config?.authType || 'none'} 
              onValueChange={(val) => setValue('config.authType', val)}
            >
              <SelectTrigger className="rounded-none"><SelectValue /></SelectTrigger>
              <SelectContent className="rounded-none">
                <SelectItem value="none">None</SelectItem>
                <SelectItem value="bearer">{t('bearer_token')}</SelectItem>
                <SelectItem value="basic">Basic Auth</SelectItem>
                <SelectItem value="apikey">{t('api_key')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {config?.authType === 'bearer' && <ConfigInput name="token" label={t('bearer_token')} type="password" />}
          {config?.authType === 'basic' && (
            <div className="grid grid-cols-2 gap-4">
              <ConfigInput name="username" label={t('username')} />
              <ConfigInput name="password" label={t('password')} type="password" />
            </div>
          )}
          {config?.authType === 'apikey' && (
            <div className="grid grid-cols-2 gap-4">
              <ConfigInput name="keyName" label={t('key_name')} placeholder="X-API-Key" />
              <ConfigInput name="keyValue" label={t('key_value')} type="password" />
            </div>
          )}
          <div className="space-y-1">
             <Label>{t('custom_headers_json')}</Label>
             <textarea 
               className="flex min-h-[80px] w-full border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 rounded-none font-mono"
               placeholder='{"X-Custom-Header": "value"}' 
               {...register('config.headers')}
             />
          </div>
        </div>
      );
    case 'postgres':
    case 'mysql':
    case 'mssql':
      const defaultPorts: any = { postgres: '5432', mysql: '3306', mssql: '1433' };
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2"><ConfigInput name="host" label={t('host')} placeholder="db.example.com" /></div>
            <div><ConfigInput name="port" label={t('port')} placeholder={defaultPorts[type]} /></div>
          </div>
          <ConfigInput name="database" label={t('database_name')} />
          <div className="grid grid-cols-2 gap-4">
            <ConfigInput name="username" label={t('username')} />
            <ConfigInput name="password" label={t('password')} type="password" />
          </div>
          {type === 'mssql' && (
             <div className="flex items-center space-x-2">
                <input 
                  type="checkbox" 
                  id="encrypt" 
                  {...register('config.encrypt')}
                  className="rounded-none border-gray-300"
                />
                <Label htmlFor="encrypt" className="mb-0">{t('encrypt_connection')}</Label>
             </div>
          )}
        </div>
      );
    case 'csv':
      const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
          try {
            const result = await integrationService.uploadFile(file);
            if (result.success) {
               setValue('config.url', result.filePath);
               // Also set the original filename if needed
               setValue('config.originalName', file.name);
            }
          } catch (error) {
            console.error('Upload failed', error);
            // We can't use toast here easily as it's outside the component, 
            // but we could pass it or just ignore for this quick implementation
          }
        }
      };

      return (
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{t('csv_source_type') || 'Source Type'}</Label>
            <Select 
              value={config?.sourceType || 'url'} 
              onValueChange={(val) => setValue('config.sourceType', val)}
            >
              <SelectTrigger className="rounded-none"><SelectValue /></SelectTrigger>
              <SelectContent className="rounded-none">
                <SelectItem value="url">{t('url') || 'Public URL'}</SelectItem>
                <SelectItem value="upload">{t('file_upload') || 'File Upload'}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {(config?.sourceType === 'upload') ? (
            <div className="space-y-2">
               <Label>{t('upload_csv') || 'Upload CSV File'}</Label>
               <div className="flex items-center gap-2">
                 <Input 
                   type="file" 
                   accept=".csv"
                   onChange={handleFileUpload}
                   className="rounded-none cursor-pointer"
                 />
               </div>
               {config?.url && (
                 <p className="text-xs text-green-600 flex items-center mt-1">
                   <Check className="h-3 w-3 mr-1" />
                   File uploaded: {config.originalName || config.url}
                 </p>
               )}
               <Input type="hidden" {...register('config.url')} />
               <Input type="hidden" {...register('config.originalName')} />
            </div>
          ) : (
            <ConfigInput name="url" label={t('csv_url') || 'CSV URL'} placeholder="https://example.com/data.csv" />
          )}
          
          <div className="space-y-1">
             <div className="flex items-center space-x-2">
                <input 
                  type="checkbox" 
                  id="hasHeader" 
                  {...register('config.hasHeader')}
                  defaultChecked={true}
                  className="rounded-none border-gray-300"
                />
                <Label htmlFor="hasHeader" className="mb-0">{t('has_header_row') || 'First row is header'}</Label>
             </div>
          </div>
          
          <ConfigInput name="delimiter" label={t('delimiter') || 'Delimiter'} placeholder="," description="Default: Comma (,)" />
        </div>
      );
    case 'google_sheets':
      return (
        <div className="space-y-4">
          <div className="space-y-1">
            <Label>{t('service_account_json')}</Label>
            <textarea 
              className="flex min-h-[100px] w-full border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 rounded-none font-mono"
              placeholder='{"type": "service_account", ...}' 
              {...register('config.serviceAccountJson')}
            />
          </div>
          <ConfigInput name="spreadsheetId" label={t('spreadsheet_id')} />
        </div>
      );
    case 'airtable':
      return (
        <div className="space-y-4">
          <ConfigInput name="apiKey" label={t('personal_access_token')} type="password" placeholder="pat.xxxxxxxx" />
          <ConfigInput name="baseId" label={t('base_id')} placeholder="appxxxxxxxx" />
        </div>
      );
    case 'graphql':
      return (
        <div className="space-y-4">
          <ConfigInput name="endpoint" label={t('endpoint_url')} placeholder="https://api.example.com/graphql" />
          <div className="space-y-1">
            <Label>{t('headers_json')}</Label>
            <textarea 
              className="flex min-h-[80px] w-full border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 rounded-none font-mono"
              placeholder='{"Authorization": "Bearer token"}' 
              {...register('config.headers')}
            />
          </div>
        </div>
      );
    case 'stripe':
      return (
        <div className="space-y-4">
          <ConfigInput name="secretKey" label={t('secret_key')} type="password" placeholder="sk_test_..." />
          <ConfigInput name="publishableKey" label={t('publishable_key')} placeholder="pk_test_..." />
        </div>
      );
    case 'slack':
      return (
        <div className="space-y-4">
          <ConfigInput name="botToken" label={t('bot_token')} type="password" placeholder="xoxb-..." />
          <ConfigInput name="signingSecret" label={t('signing_secret')} type="password" />
        </div>
      );
    case 'discord':
      return (
        <div className="space-y-4">
          <ConfigInput name="webhookUrl" label={t('webhook_url')} placeholder="https://discord.com/api/webhooks/..." />
        </div>
      );
    case 'teams':
      return (
        <div className="space-y-4">
          <ConfigInput name="webhookUrl" label={t('webhook_url')} placeholder="https://outlook.office.com/webhook/..." />
        </div>
      );
    case 'twilio':
      return (
        <div className="space-y-4">
          <ConfigInput name="accountSid" label={t('account_sid')} placeholder="AC..." />
          <ConfigInput name="authToken" label={t('auth_token')} type="password" />
          <ConfigInput name="fromNumber" label={t('from_phone_number')} placeholder="+15550000000" />
        </div>
      );
    case 'ftp_upload':
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2"><ConfigInput name="host" label={t('host')} placeholder="ftp.example.com" /></div>
            <div><ConfigInput name="port" label={t('port')} placeholder="21" /></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <ConfigInput name="username" label={t('username')} />
            <ConfigInput name="password" label={t('password')} type="password" />
          </div>
          <div className="flex items-center space-x-2">
            <input 
              type="checkbox" 
              id="secure" 
              {...register('config.secure')}
              className="rounded-none border-gray-300"
            />
            <Label htmlFor="secure" className="mb-0">{t('secure_connection')}</Label>
          </div>
        </div>
      );
    case 'sftp_upload':
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2"><ConfigInput name="host" label={t('host')} placeholder="sftp.example.com" /></div>
            <div><ConfigInput name="port" label={t('port')} placeholder="22" /></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <ConfigInput name="username" label={t('username')} />
            <ConfigInput name="password" label={t('password')} type="password" />
          </div>
          <ConfigInput name="privateKey" label={t('private_key') || 'Private Key'} multiline placeholder="-----BEGIN OPENSSH PRIVATE KEY-----..." />
        </div>
      );
    case 'supabase':
      return (
        <div className="space-y-4">
          <ConfigInput name="url" label={t('supabase_url') || 'Project URL'} placeholder="https://xyz.supabase.co" />
          <ConfigInput name="serviceRoleSecret" label={t('supabase_service_role') || 'Service Role Key'} type="password" />
          <ConfigInput name="anonKey" label={t('supabase_anon_key') || 'Anon Key'} type="password" />
          <p className="text-xs text-muted-foreground">
            {t('supabase_config_help') || 'You can find these in your Supabase Project Settings > API. Service Role Key is required for backend operations.'}
          </p>
        </div>
      );
    case 'telegram':
      return (
        <div className="space-y-4">
          <ConfigInput name="botToken" label={t('bot_token') || 'Bot Token'} type="password" placeholder="123456789:ABCDefgh..." />
          <p className="text-xs text-muted-foreground">
            Get your bot token from <a href="https://t.me/botfather" target="_blank" rel="noopener noreferrer" className="text-primary underline">@BotFather</a> on Telegram.
          </p>
        </div>
      );
    case 'whatsapp':
      return (
        <div className="space-y-4">
          <ConfigInput name="phoneNumberId" label={t('whatsapp_phone_number_id') || 'Phone Number ID'} placeholder="1092..." />
          <ConfigInput name="accessToken" label={t('whatsapp_access_token') || 'Access Token'} type="password" />
          <ConfigInput name="businessAccountId" label={t('whatsapp_business_account_id') || 'Business Account ID'} placeholder="1234..." />
          <p className="text-xs text-muted-foreground">
            Configure these in the <a href="https://developers.facebook.com/" target="_blank" rel="noopener noreferrer" className="text-primary underline">Meta for Developers</a> console under WhatsApp &gt; Getting Started.
          </p>
        </div>
      );
    case 'openai':
      return (
        <div className="space-y-4">
          <ConfigInput name="apiKey" label={t('api_key') || 'API Key'} type="password" placeholder="sk-..." />
          <p className="text-xs text-muted-foreground">
            Create a key at <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer" className="text-primary underline">platform.openai.com/api-keys</a>. The model name (e.g. gpt-4o-mini) is chosen per workflow step, not here.
          </p>
        </div>
      );
    case 'anthropic':
      return (
        <div className="space-y-4">
          <ConfigInput name="apiKey" label={t('api_key') || 'API Key'} type="password" placeholder="sk-ant-..." />
          <p className="text-xs text-muted-foreground">
            Create a key at <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer" className="text-primary underline">console.anthropic.com</a>. The model name (e.g. claude-3-5-sonnet-20241022) is chosen per workflow step, not here.
          </p>
        </div>
      );
    case 'ollama':
      return (
        <div className="space-y-4">
          <ConfigInput name="baseUrl" label={t('ollama_base_url') || 'Ollama URL'} placeholder="http://localhost:11434" />
          <p className="text-xs text-muted-foreground">
            The base URL of your self-hosted Ollama server. No API key needed - the model name is chosen per workflow step.
          </p>
        </div>
      );
    default:
      return <div className="text-muted-foreground italic">{t('no_specific_config')}</div>;
  }
}
