'use client';

import React, { useEffect, useState, useRef } from 'react';
import { FormField } from '@/types/form-builder';
import { Plugin } from '@/lib/plugin-service';
import { Input } from '@/components/ui/input';
import { Loader2 } from 'lucide-react';
import { API_BASE_URL } from '@/lib/api';

interface PluginFieldRendererProps {
  field: FormField;
  plugin: Plugin;
  value: any;
  onChange: (value: any) => void;
  readOnly?: boolean;
}

export function PluginFieldRenderer({ field, plugin, value, onChange, readOnly }: PluginFieldRendererProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadedPlugin = useRef<any>(null);

  useEffect(() => {
    // Check if already loaded in registry
    const registry = (window as any).pluginRegistry || {};
    if (registry[plugin.key]) {
       loadedPlugin.current = registry[plugin.key];
       setIsLoaded(true);
       return;
    }

    // Determine script source
    const scriptSrc = plugin.scriptUrl || `${API_BASE_URL}/plugins/${plugin.id}/script.js`;

    const handleLoad = (e: CustomEvent) => {
        if (e.detail) {
            loadedPlugin.current = e.detail;
            setIsLoaded(true);
        }
    };

    // Always attach a fresh listener on every mount, even if a script tag from a prior
    // mount is already present or in flight - a ref-guarded "only listen once" skip here
    // previously meant React Strict Mode's dev-only double-invoke of this effect (mount,
    // cleanup, mount again) could remove the one listener and never re-add it, missing the
    // registration event entirely and leaving the field stuck on "Loading..." forever even
    // though the plugin had, in fact, registered. The registry check above is what actually
    // catches that race if the event fired before this listener re-attached.
    window.addEventListener(`plugin-loaded-${plugin.key}` as any, handleLoad);

    // Check if script tag already exists to avoid duplicate network requests
    const existingScript = document.querySelector(`script[src="${scriptSrc}"]`);
    if (!existingScript) {
        const script = document.createElement('script');
        script.src = scriptSrc;
        script.async = true;
        script.onerror = () => setError('Failed to load plugin script');
        document.body.appendChild(script);
    }

    return () => {
       window.removeEventListener(`plugin-loaded-${plugin.key}` as any, handleLoad);
    };
  }, [plugin.id, plugin.key, plugin.scriptUrl]);

  if (error) {
      return (
        <div className="p-2 border border-red-200 bg-red-50 rounded text-xs text-red-600">
            Failed to load {plugin.name}: {error}
        </div>
      );
  }

  if (!isLoaded) {
      return (
        <div className="flex items-center gap-2 p-2 text-xs text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            Loading {plugin.name}...
        </div>
      );
  }

  // Render the plugin
  if (loadedPlugin.current && typeof loadedPlugin.current.render === 'function') {
     try {
        return loadedPlugin.current.render({ field, value, onChange, readOnly, config: plugin.configSchema });
     } catch (e) {
         console.error('Plugin render error:', e);
         return <div className="text-red-500 text-xs">Plugin Error</div>;
     }
  }

  return (
    <div className="space-y-2">
      <div className="text-xs text-muted-foreground flex items-center gap-2">
        <span className="bg-yellow-100 text-yellow-800 px-1.5 py-0.5 rounded text-[10px] font-medium">PLUGIN</span>
        <span>{plugin.name} (Fallback)</span>
      </div>
      <Input
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        disabled={readOnly}
        placeholder={field.placeholder || `Enter ${plugin.name}...`}
        className="border-dashed border-yellow-300 focus:border-yellow-500 focus:ring-yellow-200"
      />
    </div>
  );
}
