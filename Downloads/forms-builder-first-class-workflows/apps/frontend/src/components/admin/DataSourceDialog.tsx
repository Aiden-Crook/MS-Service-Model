import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Database, Server, Globe, FileText, Upload, Plug } from 'lucide-react';
import { dataSourceService } from '@/services/data-source.service';

// ... (rest of imports)
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useToast } from '@/components/ui/use-toast';
import { integrationService } from '@/services/integration.service';
import { useAuth } from '@/lib/auth';

const formSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  type: z.enum(['database', 'api', 'file', 'supabase']),
  subType: z.string().min(1, 'Connector type is required'),
  config: z.record(z.string(), z.any())
});

type FormData = z.infer<typeof formSchema>;

const CONNECTOR_TYPES = {
  database: [
    { value: 'postgres', label: 'PostgreSQL' },
    { value: 'mysql', label: 'MySQL' },
    { value: 'mssql', label: 'SQL Server' },
    { value: 'supabase', label: 'Supabase' }
  ],
  api: [
    { value: 'rest', label: 'REST API' },
    { value: 'graphql', label: 'GraphQL' }
  ],
  file: [
    { value: 'csv', label: 'CSV' },
    { value: 'json', label: 'JSON' },
    { value: 'xml', label: 'XML' }
  ]
};

interface DataSourceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData?: any;
  onSuccess: () => void;
}

/**
 * Dialog component for creating or editing data sources with schema discovery.
 * Supports database, API, and file-based connectors with dynamic configuration.
 * Provides schema discovery for databases to select available tables and fields.
 * @param open - Whether the dialog is currently open
 * @param onOpenChange - Callback to open/close the dialog
 * @param initialData - Existing data source data for edit mode (optional)
 * @param onSuccess - Callback to refresh data source list after successful save
 */
export function DataSourceDialog({ open, onOpenChange, initialData, onSuccess }: DataSourceDialogProps) {
  const { toast } = useToast();
  const { tenantId } = useAuth();
  const [activeTab, setActiveTab] = useState('connection');
  const [discoveredSchema, setDiscoveredSchema] = useState<any>(null);
  const [selectedEntities, setSelectedEntities] = useState<any[]>([]);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isTestingConnection, setIsTestingConnection] = useState(false);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: initialData?.name || '',
      description: initialData?.description || '',
      type: initialData?.config?.type || 'database',
      subType: initialData?.config?.subType || '',
      config: initialData?.config || {}
    }
  });

  const { register, handleSubmit, setValue, watch, formState: { errors } } = form;
  const type = watch('type');
  const subType = watch('subType');
  const config = (watch('config') || {}) as Record<string, any>;

  useEffect(() => {
    if (open) {
      if (initialData) {
        form.reset({
          name: initialData.name || '',
          description: initialData.description || '',
          type: initialData.config?.type || 'database',
          subType: initialData.config?.subType || '',
          config: initialData.config || {}
        });
        setSelectedEntities(initialData.entities || []);
      } else {
        form.reset({
          name: '',
          description: '',
          type: 'database',
          subType: '',
          config: {}
        });
        setSelectedEntities([]);
        setDiscoveredSchema(null);
        setActiveTab('connection');
      }
    }
  }, [open, initialData, form]);

  const handleDiscoverSchema = async () => {
    setIsDiscovering(true);
    try {
      // If we have an ID, use it. Otherwise pass config.
      const id = initialData?.id;
      const currentConfig = form.getValues('config');
      const currentType = form.getValues('type');
      const currentSubType = form.getValues('subType');
      
      const configToTest = {
        ...currentConfig,
        type: currentType,
        subType: currentSubType
      };

      const result = await dataSourceService.discoverSchema(id, configToTest);
      setDiscoveredSchema(result);
      
      // Auto-select entities if none selected yet
      if (result.entities && selectedEntities.length === 0) {
         // Default to selecting all or main
         setSelectedEntities(result.entities.map((e: any) => ({
           ...e,
           selected: true,
           fields: e.fields.map((f: any) => ({ ...f, selected: true }))
         })));
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to discover schema",
        variant: "destructive",
      });
    } finally {
      setIsDiscovering(false);
    }
  };

  const handleTestConnection = async () => {
    setIsTestingConnection(true);
    try {
      const currentConfig = form.getValues('config');
      const currentType = form.getValues('type');
      const currentSubType = form.getValues('subType');

      // Map this dialog's type/subType onto the connection-test type the backend understands
      // (database connectors are tested by their concrete driver name, e.g. 'postgres').
      const testType = currentType === 'database'
        ? (currentSubType === 'supabase' ? 'supabase' : currentSubType)
        : currentType === 'file'
          ? currentSubType
          : currentType === 'api' && currentSubType === 'graphql'
            ? 'graphql'
            : currentType;

      const result = await integrationService.testConnection({ type: testType, config: currentConfig });

      toast({
        title: result.success ? 'Success' : 'Connection failed',
        description: result.message || (result.success ? 'Connection succeeded' : 'Unable to connect'),
        variant: result.success ? 'default' : 'destructive',
      });
    } catch (error: any) {
      // The backend returns a 4xx status with a specific, actionable message (e.g. bad host,
      // missing fields, auth failure) when a connection test fails, which makes axios reject
      // rather than resolve. Surface that message instead of a generic one so this catch block
      // isn't strictly worse than the "success but reported as failure" branch above.
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to test connection',
        variant: 'destructive',
      });
    } finally {
      setIsTestingConnection(false);
    }
  };

  const toggleEntity = (entityName: string, checked: boolean) => {
    if (!discoveredSchema) return;
    
    if (checked) {
       const entity = discoveredSchema.entities.find((e: any) => e.name === entityName);
       if (entity) {
         setSelectedEntities(prev => [...prev, { ...entity, selected: true, fields: entity.fields.map((f: any) => ({ ...f, selected: true })) }]);
       }
    } else {
       setSelectedEntities(prev => prev.filter((e: any) => e.name !== entityName));
    }
  };

  const toggleField = (entityName: string, fieldName: string, checked: boolean) => {
     setSelectedEntities(prev => prev.map((e: any) => {
       if (e.name === entityName) {
         return {
           ...e,
           fields: e.fields.map((f: any) => f.name === fieldName ? { ...f, selected: checked } : f)
         };
       }
       return e;
     }));
  };

  const onSubmit = async (data: FormData) => {
    setIsSubmitting(true);
    try {
      const payload = {
        name: data.name,
        description: data.description,
        // integrationId: undefined, // Standalone data source
        config: {
          ...data.config,
          type: data.type,
          subType: data.subType
        },
        entities: selectedEntities,
        tenantId: tenantId || ''
      };

      if (initialData) {
        await dataSourceService.update(initialData.id, payload);
        toast({ title: "Success", description: "Form data source updated" });
      } else {
        await dataSourceService.create(payload);
        toast({ title: "Success", description: "Form data source created" });
      }
      onSuccess();
      onOpenChange(false);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save form data source",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateConfig = (key: string, value: any) => {
    setValue('config', { ...config, [key]: value });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setIsUploading(true);
    try {
      const result = await integrationService.uploadFile(file);
      if (result.filePath) {
        // Update both url and sourceType
        setValue('config', { ...config, url: result.filePath, sourceType: 'upload' });
        toast({ title: "Success", description: "File uploaded successfully" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Upload failed", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[1000px] max-w-[95vw] sm:max-w-[1000px] p-0 overflow-hidden">
        <SheetHeader className="p-6 border-b">
          <SheetTitle>{initialData ? 'Edit Form Data Source' : 'Add Form Data Source'}</SheetTitle>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="connection">Connection</TabsTrigger>
            <TabsTrigger value="schema" disabled={!type}>Data Model</TabsTrigger>
          </TabsList>

          <TabsContent value="connection">
             <form id="ds-form" onSubmit={handleSubmit(onSubmit)} className="space-y-6 p-6">
                {/* Existing Form Content */}
                <div className="grid grid-cols-2 gap-4">
                  {/* ... (Name, Type fields) */}
                  <div className="space-y-2">
                    <Label>Name</Label>
                    <Input {...register('name')} placeholder="e.g. Production DB" />
                    {errors.name && <p className="text-sm text-red-500">{errors.name.message}</p>}
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Type</Label>
                    <Select 
                      value={type} 
                      onValueChange={(val) => {
                        setValue('type', val as any);
                        setValue('subType', '');
                        setValue('config', {});
                      }}
                      disabled={!!initialData}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="database">Database</SelectItem>
                        <SelectItem value="api">API</SelectItem>
                        <SelectItem value="file">File</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Connector</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {CONNECTOR_TYPES[type as keyof typeof CONNECTOR_TYPES]?.map((connector) => (
                      <div
                        key={connector.value}
                        className={`cursor-pointer border rounded-md p-3 flex flex-col items-center justify-center space-y-2 hover:bg-gray-50 transition-colors ${subType === connector.value ? 'ring-2 ring-primary border-primary bg-primary/5' : ''}`}
                        onClick={() => !initialData && setValue('subType', connector.value)}
                      >
                         {(type === 'database' || connector.value === 'supabase') && <Database className="h-6 w-6 text-gray-500" />}
                         {type === 'api' && <Globe className="h-6 w-6 text-gray-500" />}
                         {type === 'file' && <FileText className="h-6 w-6 text-gray-500" />}
                         <span className="text-xs font-medium">{connector.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea {...register('description')} placeholder="Optional description..." />
                </div>

                <div className="border-t pt-4">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="font-semibold">Configuration</h3>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleTestConnection}
                      disabled={isTestingConnection || !subType}
                    >
                      {isTestingConnection ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plug className="mr-2 h-4 w-4" />}
                      Test Connection
                    </Button>
                  </div>
                  {/* ... (Configuration fields based on type) */}
                  {type === 'database' && subType !== 'supabase' && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Host</Label>
                          <Input 
                            value={config?.host || ''} 
                            onChange={(e) => updateConfig('host', e.target.value)} 
                            placeholder="localhost"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Port</Label>
                          <Input 
                            type="number" 
                            value={config?.port || ''} 
                            onChange={(e) => updateConfig('port', parseInt(e.target.value))} 
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Database Name</Label>
                          <Input
                            value={config?.database || ''}
                            onChange={(e) => updateConfig('database', e.target.value)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Username</Label>
                          <Input
                            value={config?.username || ''}
                            onChange={(e) => updateConfig('username', e.target.value)}
                          />
                        </div>
                      </div>
                      {(subType === 'postgres' || subType === 'mssql') && (
                        <div className="space-y-2">
                          <Label>Schema (optional)</Label>
                          <Input
                            value={config?.schema || ''}
                            onChange={(e) => updateConfig('schema', e.target.value)}
                            placeholder={subType === 'postgres' ? 'public' : 'dbo'}
                          />
                        </div>
                      )}
                      <div className="space-y-2">
                        <Label>Password</Label>
                        <Input 
                          type="password" 
                          value={config?.password || ''} 
                          onChange={(e) => updateConfig('password', e.target.value)} 
                        />
                      </div>
                      <div className="flex items-center space-x-2">
                        <Checkbox
                          checked={config?.ssl || false}
                          onCheckedChange={(checked) => updateConfig('ssl', checked)}
                        />
                        <Label>Enable SSL</Label>
                      </div>

                      {config?.ssl && (
                        <div className="flex items-center space-x-2 pl-6">
                          <Checkbox
                            checked={config?.sslRejectUnauthorized !== false}
                            onCheckedChange={(checked) => updateConfig('sslRejectUnauthorized', checked)}
                          />
                          <Label>Reject unauthorized certificates (verify TLS)</Label>
                        </div>
                      )}

                      <KeyValueListEditor
                        label="Advanced: Extra Connection Parameters (optional)"
                        addLabel="Add Parameter"
                        keyPlaceholder="e.g. connectionTimeoutMillis"
                        valuePlaceholder="e.g. 5000"
                        items={config?.extraParams || []}
                        onChange={(extraParams) => updateConfig('extraParams', extraParams)}
                      />
                    </div>
                  )}

                  {type === 'api' && subType !== 'graphql' && (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label>Base URL</Label>
                        <Input
                          value={config?.baseUrl || ''}
                          onChange={(e) => updateConfig('baseUrl', e.target.value)}
                          placeholder="https://api.example.com"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Authentication Type</Label>
                        <Select
                          value={config?.authType || 'none'}
                          onValueChange={(val) => updateConfig('authType', val)}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">None</SelectItem>
                            <SelectItem value="basic">Basic Auth</SelectItem>
                            <SelectItem value="bearer">Bearer Token</SelectItem>
                            <SelectItem value="apiKey">API Key</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {(config?.authType === 'basic' || config?.authType === 'apiKey') && (
                         <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label>{config.authType === 'apiKey' ? 'Key Name' : 'Username'}</Label>
                              <Input
                                value={config?.authKey || ''}
                                onChange={(e) => updateConfig('authKey', e.target.value)}
                              />
                            </div>
                            <div className="space-y-2">
                              <Label>{config.authType === 'apiKey' ? 'Key Value' : 'Password'}</Label>
                               <Input
                                type="password"
                                value={config?.authValue || ''}
                                onChange={(e) => updateConfig('authValue', e.target.value)}
                              />
                            </div>
                         </div>
                      )}

                      {config?.authType === 'bearer' && (
                         <div className="space-y-2">
                            <Label>Token</Label>
                            <Input
                              type="password"
                              value={config?.authToken || ''}
                              onChange={(e) => updateConfig('authToken', e.target.value)}
                            />
                         </div>
                      )}

                      <KeyValueListEditor
                        label="Headers (optional)"
                        addLabel="Add Header"
                        keyPlaceholder="Header name"
                        valuePlaceholder="Header value"
                        items={config?.headers || []}
                        onChange={(headers) => updateConfig('headers', headers)}
                      />
                    </div>
                  )}

                  {type === 'api' && subType === 'graphql' && (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label>Endpoint</Label>
                        <Input
                          value={config?.endpoint || ''}
                          onChange={(e) => updateConfig('endpoint', e.target.value)}
                          placeholder="https://api.example.com/graphql"
                        />
                      </div>

                      <KeyValueListEditor
                        label="Headers (optional)"
                        addLabel="Add Header"
                        keyPlaceholder="Header name"
                        valuePlaceholder="Header value"
                        items={config?.headers || []}
                        onChange={(headers) => updateConfig('headers', headers)}
                      />
                    </div>
                  )}

                  {type === 'file' && (
                    <div className="space-y-4">
                       <div className="space-y-2">
                        <Label>File URL / Path</Label>
                        <div className="flex gap-2">
                          <Input 
                            value={config?.url || ''} 
                            onChange={(e) => setValue('config', { ...config, url: e.target.value, sourceType: 'url' })} 
                            placeholder="https://example.com/data.csv or upload a file"
                          />
                          <div className="relative">
                            <Input
                              type="file"
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                              onChange={handleFileUpload}
                              disabled={isUploading}
                            />
                            <Button type="button" variant="outline" className="w-full" disabled={isUploading}>
                              {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                            </Button>
                          </div>
                        </div>
                        <p className="text-xs text-gray-500">
                          Provide a public URL or upload a file directly.
                        </p>
                      </div>
                    </div>
                  )}

                  {(type === 'supabase' || (type === 'database' && subType === 'supabase')) && (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label>Project URL</Label>
                        <Input 
                          value={config?.host || config?.url || ''} 
                          onChange={(e) => updateConfig('host', e.target.value)} 
                          placeholder="https://xyz.supabase.co"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Service Role API Key</Label>
                        <Input 
                          type="password"
                          value={config?.serviceRoleSecret || config?.anonKey || ''} 
                          onChange={(e) => updateConfig('serviceRoleSecret', e.target.value)} 
                          placeholder="supabase_service_role_key"
                        />
                        <p className="text-xs text-gray-500">
                          Requires service_role key for schema discovery and full access.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
             </form>
          </TabsContent>
          
          <TabsContent value="schema" className="p-6 space-y-4">
            <div className="flex justify-between items-center">
              <div className="space-y-1">
                <h3 className="text-lg font-medium">Data Model</h3>
                <p className="text-sm text-gray-500">Select tables and fields to be available in forms.</p>
              </div>
              <Button onClick={handleDiscoverSchema} disabled={isDiscovering} variant="outline">
                {isDiscovering ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Database className="mr-2 h-4 w-4" />}
                Refresh Schema
              </Button>
            </div>

            <ScrollArea className="h-[400px] border rounded-md p-4">
              {(!discoveredSchema && selectedEntities.length === 0) ? (
                 <div className="flex flex-col items-center justify-center h-full text-gray-400">
                   <Database className="h-12 w-12 mb-2 opacity-50" />
                   <p>Click "Refresh Schema" to fetch available tables and fields.</p>
                 </div>
              ) : (
                <div className="space-y-6">
                  {(discoveredSchema?.entities || selectedEntities).map((entity: any) => {
                     const isSelected = selectedEntities.some((e: any) => e.name === entity.name);
                     const selectedEntity = selectedEntities.find((e: any) => e.name === entity.name);
                     
                     return (
                       <div key={entity.name} className="border rounded-lg p-4 space-y-4">
                         <div className="flex items-center space-x-2">
                           <Checkbox 
                             checked={isSelected} 
                             onCheckedChange={(checked) => toggleEntity(entity.name, !!checked)} 
                           />
                           <div className="flex-1">
                             <Label className="text-base font-semibold">{entity.label || entity.name}</Label>
                             <Badge variant="secondary" className="ml-2 text-xs">{entity.type}</Badge>
                           </div>
                         </div>
                         
                         {isSelected && (
                           <div className="pl-6 pt-2">
                             <Table>
                               <TableHeader>
                                 <TableRow>
                                   <TableHead className="w-[50px]">Use</TableHead>
                                   <TableHead>Field Name</TableHead>
                                   <TableHead>Type</TableHead>
                                 </TableRow>
                               </TableHeader>
                               <TableBody>
                                 {(selectedEntity?.fields || entity.fields).map((field: any) => (
                                   <TableRow key={field.name}>
                                     <TableCell>
                                       <Checkbox 
                                         checked={field.selected !== false} 
                                         onCheckedChange={(checked) => toggleField(entity.name, field.name, !!checked)} 
                                       />
                                     </TableCell>
                                     <TableCell className="font-medium">{field.label || field.name}</TableCell>
                                     <TableCell className="text-gray-500 text-xs">{field.type}</TableCell>
                                   </TableRow>
                                 ))}
                               </TableBody>
                             </Table>
                           </div>
                         )}
                       </div>
                     );
                  })}
                </div>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>
        </div>

        <SheetFooter className="p-6 border-t">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" onClick={handleSubmit(onSubmit)} disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {initialData ? 'Update Form Data Source' : 'Create Form Data Source'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

// Reusable add/edit/remove editor for config fields stored as an array of {key, value}
// pairs (API headers, DB extra connection params) — array rather than object so rows keep
// a stable identity while the key itself is being edited.
function KeyValueListEditor({
  label,
  addLabel,
  keyPlaceholder,
  valuePlaceholder,
  items,
  onChange
}: {
  label: string;
  addLabel: string;
  keyPlaceholder: string;
  valuePlaceholder: string;
  items: { key: string; value: string }[];
  onChange: (items: { key: string; value: string }[]) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <Label>{label}</Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange([...items, { key: '', value: '' }])}
        >
          {addLabel}
        </Button>
      </div>
      {items.map((item, index) => (
        <div key={index} className="grid grid-cols-[1fr_1fr_auto] gap-2">
          <Input
            value={item.key}
            placeholder={keyPlaceholder}
            onChange={(e) => onChange(items.map((it, i) => (i === index ? { ...it, key: e.target.value } : it)))}
          />
          <Input
            value={item.value}
            placeholder={valuePlaceholder}
            onChange={(e) => onChange(items.map((it, i) => (i === index ? { ...it, value: e.target.value } : it)))}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onChange(items.filter((_, i) => i !== index))}
          >
            Remove
          </Button>
        </div>
      ))}
    </div>
  );
}
