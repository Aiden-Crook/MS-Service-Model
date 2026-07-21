'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { BACKEND_URL } from '@/lib/api';

interface PluginRendererProps {
  pluginKey: string;
  componentName: string;
  scriptUrl?: string;
  props?: any;
  onComplete?: (result: any) => void;
}

export function PluginRenderer({ pluginKey, componentName, scriptUrl, props, onComplete }: PluginRendererProps) {
  const [Component, setComponent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadPlugin = async () => {
      try {
        setLoading(true);
        setError(null);

        // 1. Check registry first
        const registry = (window as any).pluginRegistry || {};
        const plugin = registry[pluginKey];

        if (plugin && plugin[componentName]) {
          setComponent(() => plugin[componentName]);
          setLoading(false);
          return;
        }

        // 2. Load script if needed
        if (scriptUrl) {
          // Resolve full URL if relative
          const fullScriptUrl = scriptUrl.startsWith('/') 
            ? `${BACKEND_URL}${scriptUrl}` 
            : scriptUrl;

          // Check if script is already loaded
          const existingScript = document.querySelector(`script[src="${fullScriptUrl}"]`);
          if (!existingScript) {
            await new Promise((resolve, reject) => {
              const script = document.createElement('script');
              script.src = fullScriptUrl;
              script.async = true;
              script.onload = resolve;
              script.onerror = () => reject(new Error(`Failed to load plugin script: ${fullScriptUrl}`));
              document.body.appendChild(script);
            });
          }

          // 3. Check registry again after load
          // Give a small delay for execution if needed, or listen for event
          // Ideally the script execution happens synchronously after load or emits an event
          // We can also listen for the custom event dispatched by registerPlugin
          
          // Re-check registry
          const updatedRegistry = (window as any).pluginRegistry || {};
          const updatedPlugin = updatedRegistry[pluginKey];
          
          if (updatedPlugin && updatedPlugin[componentName]) {
            setComponent(() => updatedPlugin[componentName]);
          } else {
             // Wait for event?
             const waitForEvent = new Promise((resolve, reject) => {
                 const handler = (e: CustomEvent) => {
                     const impl = e.detail;
                     if (impl && impl[componentName]) {
                         setComponent(() => impl[componentName]);
                         resolve(true);
                     }
                     window.removeEventListener(`plugin-loaded-${pluginKey}`, handler as EventListener);
                 };
                 window.addEventListener(`plugin-loaded-${pluginKey}`, handler as EventListener);
                 
                 // Timeout
                 setTimeout(() => {
                     window.removeEventListener(`plugin-loaded-${pluginKey}`, handler as EventListener);
                     // Final check
                     const finalRegistry = (window as any).pluginRegistry || {};
                     if (finalRegistry[pluginKey]?.[componentName]) {
                         setComponent(() => finalRegistry[pluginKey][componentName]);
                         resolve(true);
                     } else {
                         // reject(new Error(`Component ${componentName} not found in plugin ${pluginKey}`));
                         // Don't reject immediately, maybe it was already loaded but we missed the event?
                         // Actually if we missed the event, it should be in registry.
                         // So if it's not in registry and timeout, it's missing.
                         if ((window as any).pluginRegistry?.[pluginKey]) {
                             reject(new Error(`Plugin loaded but component ${componentName} not found`));
                         } else {
                             reject(new Error(`Plugin ${pluginKey} failed to register`));
                         }
                     }
                 }, 5000);
             });
             
             await waitForEvent;
          }
        } else {
           throw new Error('Plugin not found and no script URL provided');
        }
        
      } catch (err) {
        console.error('Plugin loading error:', err);
        setError(err instanceof Error ? err.message : 'Failed to load plugin');
      } finally {
        setLoading(false);
      }
    };

    loadPlugin();
  }, [pluginKey, componentName, scriptUrl]);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-2 text-muted-foreground">Loading plugin...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 border border-destructive/20 bg-destructive/10 text-destructive rounded-md">
        <h3 className="font-semibold">Plugin Error</h3>
        <p>{error}</p>
      </div>
    );
  }

  if (!Component) {
    return null;
  }

  return <Component {...props} onComplete={onComplete} />;
}
