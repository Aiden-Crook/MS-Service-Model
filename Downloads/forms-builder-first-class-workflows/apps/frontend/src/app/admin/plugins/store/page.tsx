'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { pluginApi, Plugin } from '@/lib/plugin-service';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, Puzzle, ArrowLeft, ShieldCheck, XCircle } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';

export default function PluginStorePage() {
  const [plugins, setPlugins] = useState<Plugin[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [installingId, setInstallingId] = useState<string | null>(null);
  const { tenantId } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    loadStore();
  }, []);

  const loadStore = async () => {
    try {
      setIsLoading(true);
      const data = await pluginApi.getStore(tenantId || undefined);
      setPlugins(data);
    } catch (error) {
      console.error('Failed to load plugin store', error);
      toast({
        title: 'Error',
        description: 'Failed to load the Plugin Store',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const isInstalled = (plugin: Plugin) => {
    const installation = plugin.installations?.find((i) => i.tenantId === tenantId);
    return !!installation?.isEnabled;
  };

  const handleToggleInstall = async (plugin: Plugin, isEnabled: boolean) => {
    if (!tenantId) {
      toast({ title: 'Error', description: 'No tenant selected', variant: 'destructive' });
      return;
    }
    setInstallingId(plugin.id);
    try {
      await pluginApi.install(plugin.id, tenantId, { isEnabled });
      toast({
        title: isEnabled ? 'Installed' : 'Uninstalled',
        description: isEnabled
          ? `${plugin.name} is now enabled for this tenant.`
          : `${plugin.name} has been disabled for this tenant.`,
      });
      loadStore();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.error || 'Failed to update plugin',
        variant: 'destructive',
      });
    } finally {
      setInstallingId(null);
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
    <div className="container py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Button variant="ghost" size="sm" onClick={() => router.push('/admin/plugins')}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              My Plugins
            </Button>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Plugin Store</h1>
          <p className="text-muted-foreground">
            Official plugins, ready to enable for this tenant.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {plugins.map((plugin) => {
          const installed = isInstalled(plugin);
          return (
            <Card key={plugin.id}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <CardTitle className="text-xl flex items-center gap-2">
                    <Puzzle className="h-5 w-5" />
                    {plugin.name}
                  </CardTitle>
                  <div className="flex flex-col gap-1 items-end">
                    <Badge variant="secondary">{plugin.type}</Badge>
                    {plugin.isVerified && (
                      <Badge variant="default" className="text-xs flex items-center gap-1">
                        <ShieldCheck className="h-3 w-3" />
                        Verified
                      </Badge>
                    )}
                  </div>
                </div>
                <CardDescription>{plugin.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-sm text-muted-foreground">
                  <p>Version: {plugin.version}</p>
                  {plugin.organizationId === null ? (
                    <p>Published by the platform team</p>
                  ) : (
                    <p>Shared by another organization</p>
                  )}
                </div>
              </CardContent>
              <CardFooter>
                {installed ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full text-red-600 hover:text-red-700 hover:bg-red-50"
                    onClick={() => handleToggleInstall(plugin, false)}
                    disabled={installingId === plugin.id}
                  >
                    {installingId === plugin.id ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <XCircle className="mr-2 h-4 w-4" />
                    )}
                    Uninstall
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={() => handleToggleInstall(plugin, true)}
                    disabled={installingId === plugin.id}
                  >
                    {installingId === plugin.id ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : null}
                    Install
                  </Button>
                )}
              </CardFooter>
            </Card>
          );
        })}

        {plugins.length === 0 && (
          <div className="col-span-full text-center py-12 bg-muted/20 rounded-lg border border-dashed">
            <Puzzle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium">Nothing in the Store yet</h3>
            <p className="text-muted-foreground">Check back soon for official plugins.</p>
          </div>
        )}
      </div>
    </div>
  );
}
