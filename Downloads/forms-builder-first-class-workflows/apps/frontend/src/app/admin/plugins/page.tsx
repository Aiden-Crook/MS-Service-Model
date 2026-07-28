'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { pluginApi, Plugin } from '@/lib/plugin-service';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, Puzzle, Settings, Upload, Download, Store, XCircle } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { Input } from '@/components/ui/input';

export default function PluginsPage() {
  const [plugins, setPlugins] = useState<Plugin[]>([]);
  const [installedPlugins, setInstalledPlugins] = useState<Plugin[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [uninstallingId, setUninstallingId] = useState<string | null>(null);
  const { tenantId, user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    loadPlugins();
  }, []);

  const loadPlugins = async () => {
    try {
      setIsLoading(true);
      const [mine, installed] = await Promise.all([
        pluginApi.getAll(tenantId || undefined),
        tenantId ? pluginApi.getInstalled(tenantId) : Promise.resolve([]),
      ]);
      setPlugins(mine);
      // Only plugins this org doesn't already own belong here - own-org plugins already
      // show above with a Configure action, and can be tenant-enabled/disabled there.
      setInstalledPlugins(installed.filter((p) => p.organizationId !== user?.organizationId));
    } catch (error) {
      console.error('Failed to load plugins', error);
      toast({
        title: 'Error',
        description: 'Failed to load plugins',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleUninstall = async (plugin: Plugin) => {
    if (!tenantId) return;
    setUninstallingId(plugin.id);
    try {
      await pluginApi.install(plugin.id, tenantId, { isEnabled: false });
      toast({ title: 'Uninstalled', description: `${plugin.name} has been disabled for this tenant.` });
      loadPlugins();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to uninstall plugin',
        variant: 'destructive',
      });
    } finally {
      setUninstallingId(null);
    }
  };

  const handleConfigure = (id: string) => {
    router.push(`/admin/plugins/${id}`);
  };

  const handlePackageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    
    const file = e.target.files[0];
    
    try {
      setIsUploading(true);
      await pluginApi.installPackage(file);
      toast({ 
        title: 'Success', 
        description: 'Plugin installed successfully' 
      });
      loadPlugins();
    } catch (error: any) {
      console.error('Install error:', error);
      toast({ 
        title: 'Error', 
        description: error.response?.data?.error || 'Failed to install plugin package', 
        variant: 'destructive' 
      });
    } finally {
      setIsUploading(false);
      e.target.value = ''; // Reset
    }
  };

  const downloadSample = () => {
      // Create a dummy manifest and script
      const manifest = {
          name: "Sample Plugin",
          key: "com.example.sample",
          version: "1.0.0",
          description: "A sample plugin structure",
          author: "Your Name",
          main: "index.js",
          type: "custom",
          configSchema: {
              type: "object",
              properties: {
                  apiKey: { type: "string", title: "API Key" }
              }
          }
      };
      
      const script = `
(function() {
  window.registerPlugin('com.example.sample', {
    SampleComponent: function(props) {
      return window.React.createElement('div', { className: 'p-4 border rounded' }, 
        'Hello from Sample Plugin! Config: ' + JSON.stringify(props)
      );
    }
  });
})();
`;

      // Since we can't easily zip in frontend without library, we can just download instructions or a text file.
      // But user wants a sample.
      // Let's just alert for now or link to docs if we had them.
      // Better: provide a small JSON file they can view.
      
      const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'manifest.sample.json';
      a.click();
      
      const scriptBlob = new Blob([script], { type: 'text/javascript' });
      const scriptUrl = URL.createObjectURL(scriptBlob);
      const b = document.createElement('a');
      b.href = scriptUrl;
      b.download = 'index.sample.js';
      b.click();
      
      toast({ title: "Downloaded Samples", description: "Please zip these files (manifest.json, index.js) to create a package." });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My Organization's Plugins</h1>
          <p className="text-muted-foreground">
            Plugins built for or by your organization. Private to your org unless shared to the Store.
          </p>
        </div>
        <div className="flex gap-2">
            <Button variant="outline" onClick={() => router.push('/admin/plugins/store')}>
                <Store className="mr-2 h-4 w-4" />
                Plugin Store
            </Button>
            <Button variant="outline" onClick={downloadSample}>
                <Download className="mr-2 h-4 w-4" />
                Sample
            </Button>
            <div className="relative">
                <Input 
                    type="file" 
                    accept=".zip" 
                    className="hidden" 
                    id="plugin-package-upload" 
                    onChange={handlePackageUpload}
                    disabled={isUploading}
                />
                <Button 
                    variant="secondary"
                    onClick={() => document.getElementById('plugin-package-upload')?.click()}
                    disabled={isUploading}
                >
                    {isUploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
                    Import Package
                </Button>
            </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {plugins.map((plugin) => (
          <Card key={plugin.id}>
            <CardHeader>
              <div className="flex justify-between items-start">
                <CardTitle className="text-xl flex items-center gap-2">
                  <Puzzle className="h-5 w-5" />
                  {plugin.name}
                </CardTitle>
                <div className="flex flex-col gap-1 items-end">
                  <Badge variant={plugin.isVerified ? "default" : "secondary"}>
                    {plugin.type}
                  </Badge>
                  {plugin.category && (
                    <Badge variant="outline" className="text-xs">
                      {plugin.category}
                    </Badge>
                  )}
                </div>
              </div>
              <CardDescription>{plugin.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-sm text-muted-foreground">
                <p>Version: {plugin.version}</p>
                <p>Key: {plugin.key}</p>
              </div>
            </CardContent>
            <CardFooter className="flex justify-between">
              <Button variant="outline" size="sm" onClick={() => handleConfigure(plugin.id)}>
                <Settings className="mr-2 h-4 w-4" />
                Configure
              </Button>
            </CardFooter>
          </Card>
        ))}
        
        {plugins.length === 0 && (
            <div className="col-span-full text-center py-12 bg-muted/20 rounded-lg border border-dashed">
                <Puzzle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium">No plugins yet</h3>
                <p className="text-muted-foreground mb-4">Import a package to build your own, or browse the Store for ready-made plugins.</p>
                <div className="flex gap-2 justify-center">
                  <Button onClick={() => document.getElementById('plugin-package-upload')?.click()}>Import Package</Button>
                  <Button variant="outline" onClick={() => router.push('/admin/plugins/store')}>Browse Store</Button>
                </div>
            </div>
        )}
      </div>

      {installedPlugins.length > 0 && (
        <div className="space-y-4 pt-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Installed from Store</h2>
            <p className="text-muted-foreground text-sm">
              Enabled for this tenant. Uninstalling turns a plugin off here without deleting it from the Store.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {installedPlugins.map((plugin) => (
              <Card key={plugin.id}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <CardTitle className="text-xl flex items-center gap-2">
                      <Puzzle className="h-5 w-5" />
                      {plugin.name}
                    </CardTitle>
                    <div className="flex flex-col gap-1 items-end">
                      <Badge variant={plugin.isVerified ? "default" : "secondary"}>
                        {plugin.type}
                      </Badge>
                      {plugin.organizationId === null && (
                        <Badge variant="outline" className="text-xs">Official</Badge>
                      )}
                    </div>
                  </div>
                  <CardDescription>{plugin.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="text-sm text-muted-foreground">
                    <p>Version: {plugin.version}</p>
                    <p>Key: {plugin.key}</p>
                  </div>
                </CardContent>
                <CardFooter>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full text-red-600 hover:text-red-700 hover:bg-red-50"
                    onClick={() => handleUninstall(plugin)}
                    disabled={uninstallingId === plugin.id}
                  >
                    {uninstallingId === plugin.id ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <XCircle className="mr-2 h-4 w-4" />
                    )}
                    Uninstall
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
