'use client';

import { useState, useEffect, Suspense } from 'react';
import { useParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { useAuth } from '@/lib/auth';
import { pluginApi, Plugin } from '@/lib/plugin-service';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/use-toast';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { Switch } from '@/components/ui/switch';
import { Loader2, ArrowLeft, Save, Trash, FileJson, Info, Terminal, XCircle, Upload } from 'lucide-react';
import { cn } from '@/lib/utils';

// Dynamic import for Monaco Editor to reduce initial bundle size
const Editor = dynamic(() => import('@monaco-editor/react'), {
  loading: () => (
    <div className="h-[600px] bg-slate-950 animate-pulse flex items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  ),
  ssr: false,
});

// Extracted to prevent re-renders losing focus
const JsonInput = ({ 
    value, 
    onChange, 
    label 
}: { 
    value: any, 
    onChange: (val: any) => void, 
    label: string 
}) => {
    const [internalValue, setInternalValue] = useState(JSON.stringify(value || {}, null, 2));
    
    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        setInternalValue(e.target.value);
        try {
            const parsed = JSON.parse(e.target.value);
            onChange(parsed);
        } catch (e) {
            // invalid json, don't update parent yet
        }
    };

    return (
      <div className="space-y-2">
        <Label>{label}</Label>
        <Textarea 
            value={internalValue} 
            onChange={handleChange}
            className="font-mono text-xs h-60" 
        />
      </div>
    );
};

export default function PluginEditorPage() {
  const params = useParams();
  const id = params.id as string;
  const isNew = id === 'new';
  const router = useRouter();
  const { toast } = useToast();
  const { user, tenantId } = useAuth();

  const [isLoading, setIsLoading] = useState(!isNew);
  const [isSaving, setIsSaving] = useState(false);
  const [isTogglingEnabled, setIsTogglingEnabled] = useState(false);
  const [activeTab, setActiveTab] = useState('general');
  const [consoleOutput, setConsoleOutput] = useState<string | null>(null);
  const [schemaKey, setSchemaKey] = useState(0);
  const [formData, setFormData] = useState<Partial<Plugin>>({
    name: '',
    key: '',
    description: '',
    version: '1.0.0',
    type: 'form-field',
    configSchema: {},
    manifest: {
      icon: 'box',
      category: 'Custom'
    },
    scriptUrl: '',
    code: `// React and ReactDOM are available globally
// Register your plugin with a unique key
window.registerPlugin("my.plugin", {
  // The render function is called when the field is displayed
  render: ({ field, value, onChange, config }) => {
    return (
      <div className="p-4 border rounded bg-white shadow-sm">
        <label className="block text-sm font-medium mb-1">{field.label}</label>
        <input 
          className="w-full p-2 border rounded"
          value={value || ''}
          onChange={e => onChange(e.target.value)}
          placeholder={field.placeholder}
        />
      </div>
    );
  }
});`,
    isPublic: false
  });

  useEffect(() => {
    if (!isNew) {
      loadPlugin();
    }
  }, [id]);

  const loadPlugin = async () => {
    try {
      setIsLoading(true);
      const data = await pluginApi.getById(id);
      // Ensure manifest exists
      if (!data.manifest) data.manifest = { icon: 'box', category: 'Custom' };
      setFormData(data);
    } catch (error) {
      console.error('Failed to load plugin', error);
      toast({
        title: 'Error',
        description: 'Failed to load plugin details',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (field: keyof Plugin, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleManifestChange = (key: string, value: string) => {
    setFormData(prev => ({
        ...prev,
        manifest: {
            ...prev.manifest,
            [key]: value
        }
    }));
  };

  const loadExampleSchema = () => {
    const example = {
      type: "object",
      properties: {
        placeholder: {
          type: "string",
          title: "Placeholder Text",
          default: "Enter value..."
        },
        isRequired: {
          type: "boolean",
          title: "Required Field",
          default: false
        }
      }
    };
    handleChange('configSchema', example);
    setSchemaKey(prev => prev + 1);
    toast({ title: 'Schema Loaded', description: 'Example configuration schema has been loaded.' });
  };
  
  const handleSave = async () => {
    setConsoleOutput(null); // Clear previous errors
    try {
      setIsSaving(true);
      if (isNew) {
        await pluginApi.create(formData);
        toast({ title: 'Success', description: 'Plugin created successfully' });
        router.push('/admin/plugins');
      } else {
        await pluginApi.update(id, formData);
        toast({ title: 'Success', description: 'Plugin updated successfully' });
      }
    } catch (error: any) {
      console.error('Failed to save plugin', error);
      
      let errorMessage = 'Failed to save plugin';
      if (error.response?.data?.error) {
        errorMessage = error.response.data.error;
      } else if (error.message) {
        errorMessage = error.message;
      }

      // Check if it's a compilation error (usually starts with "Compilation failed" or "Line")
      // The backend returns formatted compilation errors.
      const isCompilationError = errorMessage.includes('Compilation failed') || errorMessage.includes('Line ');

      if (isCompilationError) {
        setActiveTab('code');
        setConsoleOutput(errorMessage);
        // No toast for compilation errors, displayed in console instead
      } else {
        toast({
            title: 'Error',
            description: errorMessage,
            variant: 'destructive',
          });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    
    const file = e.target.files[0];
    
    try {
      setIsSaving(true);
      const result = await pluginApi.upload(file);
      
      if (result.success) {
        // Since we are uploading a file, we probably want to ensure it's used
        handleChange('scriptUrl', result.data.url);
        toast({ title: 'Success', description: 'File uploaded successfully' });
      } else {
        throw new Error(result.error || 'Upload failed');
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast({ title: 'Error', description: 'Failed to upload file', variant: 'destructive' });
    } finally {
      setIsSaving(false);
      // Reset input
      e.target.value = '';
    }
  };

  const currentInstallation = formData.installations?.find((i) => i.tenantId === tenantId);
  const isEnabledForTenant = currentInstallation?.isEnabled ?? false;

  const handleToggleEnabled = async (checked: boolean) => {
    if (!tenantId || isNew) return;
    try {
      setIsTogglingEnabled(true);
      await pluginApi.install(id, tenantId, { isEnabled: checked });
      setFormData((prev) => {
        const installations = prev.installations ? [...prev.installations] : [];
        const idx = installations.findIndex((i) => i.tenantId === tenantId);
        if (idx >= 0) {
          installations[idx] = { ...installations[idx], isEnabled: checked };
        } else {
          installations.push({
            id: `local-${tenantId}`,
            pluginId: id,
            tenantId,
            settings: {},
            isEnabled: checked,
          });
        }
        return { ...prev, installations };
      });
      toast({
        title: checked ? 'Plugin enabled' : 'Plugin disabled',
        description: checked
          ? 'This plugin is now enabled for the current tenant.'
          : 'This plugin has been disabled for the current tenant.',
      });
    } catch (error) {
      console.error('Failed to toggle plugin', error);
      toast({ title: 'Error', description: 'Failed to update plugin status for this tenant', variant: 'destructive' });
    } finally {
      setIsTogglingEnabled(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this plugin?')) return;
    
    try {
      setIsSaving(true);
      await pluginApi.delete(id);
      toast({ title: 'Success', description: 'Plugin deleted successfully' });
      router.push('/admin/plugins');
    } catch (error) {
        toast({ title: 'Error', description: 'Failed to delete plugin', variant: 'destructive' });
    } finally {
        setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container py-6 max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {isNew ? 'Create Plugin' : 'Edit Plugin'}
            </h1>
          </div>
        </div>
        <div className="flex gap-2">
            {!isNew && (
                <Button variant="destructive" size="sm" onClick={handleDelete} disabled={isSaving}>
                    <Trash className="mr-2 h-4 w-4" />
                    Delete
                </Button>
            )}
            <Button onClick={handleSave} disabled={isSaving}>
                {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                Save
            </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList>
            <TabsTrigger value="general">General</TabsTrigger>
            <TabsTrigger value="code">Code</TabsTrigger>
            <TabsTrigger value="config">Configuration</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-6 p-6 border rounded-lg bg-card">
            {!isNew && (
                <div className="flex items-center justify-between p-3 rounded-md border bg-muted/30">
                    <div>
                        <p className="text-sm font-medium">Enabled for current tenant</p>
                        <p className="text-xs text-muted-foreground">
                            Plugins must be enabled for a tenant before they appear in the workflow builder or on forms.
                        </p>
                    </div>
                    <Switch
                        checked={isEnabledForTenant}
                        disabled={isTogglingEnabled || !tenantId}
                        onCheckedChange={handleToggleEnabled}
                    />
                </div>
            )}
            <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label>Name</Label>
                    <Input 
                        value={formData.name} 
                        onChange={(e) => handleChange('name', e.target.value)} 
                        placeholder="My Plugin"
                    />
                </div>
                <div className="space-y-2">
                    <Label>Key</Label>
                    <Input 
                        value={formData.key} 
                        onChange={(e) => handleChange('key', e.target.value)} 
                        placeholder="com.example.plugin"
                        disabled={!isNew}
                    />
                </div>
            </div>

            <div className="space-y-2">
                <Label>Description</Label>
                <Textarea 
                    value={formData.description || ''} 
                    onChange={(e) => handleChange('description', e.target.value)} 
                />
            </div>

            <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label>Type</Label>
                    <Select 
                        value={formData.type} 
                        onValueChange={(val) => handleChange('type', val)}
                    >
                        <SelectTrigger>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="form-field">Form Field</SelectItem>
                            <SelectItem value="workflow-step">Workflow Step</SelectItem>
                            <SelectItem value="integration">Integration</SelectItem>
                            <SelectItem value="custom">Custom</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <Label>Version</Label>
                    <Input 
                        value={formData.version} 
                        onChange={(e) => handleChange('version', e.target.value)} 
                    />
                </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label>Icon Name (Lucide)</Label>
                    <Input 
                        value={formData.manifest?.icon || 'box'} 
                        onChange={(e) => handleManifestChange('icon', e.target.value)} 
                        placeholder="e.g. activity, box, user"
                    />
                </div>
                <div className="space-y-2">
                    <Label>Category</Label>
                    <Input 
                        value={formData.manifest?.category || 'Custom'} 
                        onChange={(e) => handleManifestChange('category', e.target.value)} 
                        placeholder="e.g. Custom Fields"
                    />
                </div>
            </div>
            
            <div className="space-y-2">
                <Label>Script URL (Optional)</Label>
                <div className="flex gap-2">
                    <Input 
                        value={formData.scriptUrl || ''} 
                        onChange={(e) => handleChange('scriptUrl', e.target.value)} 
                        placeholder="https://cdn.example.com/plugin.js"
                        className="flex-1"
                    />
                    <div className="relative">
                        <Input 
                            type="file" 
                            className="hidden" 
                            id="plugin-file-upload" 
                            onChange={handleFileUpload}
                            accept=".js,.json,.css"
                        />
                        <Button 
                            type="button" 
                            variant="outline" 
                            onClick={() => document.getElementById('plugin-file-upload')?.click()}
                            disabled={isSaving}
                        >
                            <Upload className="h-4 w-4 mr-2" />
                            Upload
                        </Button>
                    </div>
                </div>
                <p className="text-xs text-muted-foreground">
                    Auto-generated from Code tab, or provide external URL, or upload a file.
                </p>
            </div>
        </TabsContent>

        <TabsContent value="code" className="space-y-4">
            <div className={cn(
                "border rounded-md overflow-hidden shadow-sm transition-all duration-200",
                consoleOutput ? "h-[400px]" : "h-[600px]"
            )}>
                <ErrorBoundary fallback={<div className="h-full flex items-center justify-center text-red-500 bg-slate-950 p-4">Failed to load code editor. Please try refreshing the page.</div>}>
                    <Editor
                        height="100%"
                        defaultLanguage="typescript"
                        theme="vs-dark"
                        value={formData.code || ''}
                        onChange={(value) => handleChange('code', value)}
                        options={{
                            minimap: { enabled: false },
                            fontSize: 14,
                            scrollBeyondLastLine: false,
                        }}
                    />
                </ErrorBoundary>
            </div>
            
            {consoleOutput && (
                <div className="rounded-md bg-slate-950 border border-slate-800 shadow-sm overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-300">
                    <div className="flex items-center justify-between px-4 py-2 bg-slate-900 border-b border-slate-800">
                        <div className="flex items-center gap-2 text-slate-400">
                            <Terminal className="h-4 w-4" />
                            <span className="text-xs font-mono font-medium">Build Output</span>
                        </div>
                        <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-6 w-6 text-slate-400 hover:text-white" 
                            onClick={() => setConsoleOutput(null)}
                        >
                            <XCircle className="h-4 w-4" />
                        </Button>
                    </div>
                    <div className="p-4 overflow-auto max-h-[200px] font-mono text-xs">
                        <pre className="text-red-400 whitespace-pre-wrap">{consoleOutput}</pre>
                    </div>
                </div>
            )}

            {!consoleOutput && (
                <div className="flex justify-between items-center text-sm text-muted-foreground px-1">
                    <p>Write your plugin logic here. Supports JSX/TSX.</p>
                    <p>Will be compiled to ES2020 JavaScript on save.</p>
                </div>
            )}
        </TabsContent>

        <TabsContent value="config" className="space-y-6 p-6 border rounded-lg bg-card">
            <div className="bg-blue-50 p-4 rounded-md border border-blue-100 mb-4 space-y-2">
                <div className="flex items-center gap-2">
                    <Info className="h-4 w-4 text-blue-700" />
                    <h3 className="font-semibold text-blue-900 text-sm">Configuration Schema</h3>
                </div>
                <p className="text-xs text-blue-700 leading-relaxed">
                    Define the settings available to users when they install or use this plugin.
                    This uses <strong>JSON Schema</strong> standard.
                    For example, if your plugin needs an API Key, you can define it here so the system automatically generates a form for the user to enter it.
                </p>
                <div className="pt-2">
                    <Button 
                        variant="outline" 
                        size="sm" 
                        className="text-blue-700 border-blue-200 hover:bg-blue-100 h-7 text-xs"
                        onClick={loadExampleSchema}
                    >
                        <FileJson className="mr-2 h-3 w-3" />
                        Load Example Schema
                    </Button>
                </div>
            </div>

            <JsonInput 
                key={`schema-${schemaKey}`}
                label="Properties Definition (JSON Schema)" 
                value={formData.configSchema}
                onChange={(val) => handleChange('configSchema', val)}
            />

            <div className="bg-purple-50 p-4 rounded-md border border-purple-100 mb-4 mt-8 space-y-2">
                <div className="flex items-center gap-2">
                    <Info className="h-4 w-4 text-purple-700" />
                    <h3 className="font-semibold text-purple-900 text-sm">Plugin Manifest</h3>
                </div>
                <p className="text-xs text-purple-700 leading-relaxed">
                    Define the inputs and outputs for your plugin. This tells the system how to interact with your code.
                    Required for <strong>Workflow Steps</strong> to show up correctly in the builder.
                </p>
            </div>

            <JsonInput 
                label="Manifest (Inputs/Outputs)" 
                value={formData.manifest}
                onChange={(val) => handleChange('manifest', val)}
            />
        </TabsContent>
      </Tabs>
    </div>
  );
}
