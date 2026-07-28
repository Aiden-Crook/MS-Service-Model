'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { pluginApi, Plugin } from './plugin-service';
import { useAuth } from './auth';

interface PluginContextType {
  plugins: Plugin[];
  isLoading: boolean;
  refreshPlugins: () => Promise<void>;
  getPluginByType: (type: string) => Plugin[];
}

const PluginContext = createContext<PluginContextType | undefined>(undefined);
export { PluginContext };

export function PluginProvider({ children }: { children: ReactNode }) {
  const [plugins, setPlugins] = useState<Plugin[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { tenantId } = useAuth();

  const refreshPlugins = async () => {
    if (!tenantId) return;

    try {
      setIsLoading(true);
      // A plugin usable in this tenant's builder/forms can come from either scope - the
      // org's own plugins, or one installed from the Store (official, or shared by
      // another org) - so both lists need fetching and merging, not just "mine".
      const [mine, store] = await Promise.all([
        pluginApi.getAll(tenantId),
        pluginApi.getStore(tenantId),
      ]);
      const byId = new Map<string, Plugin>();
      [...mine, ...store].forEach((p: Plugin) => byId.set(p.id, p));
      // Only plugins actually installed AND enabled for this tenant belong in the builder.
      const enabled = Array.from(byId.values()).filter(p => p.installations?.some(i => i.tenantId === tenantId && i.isEnabled));
      setPlugins(enabled);
    } catch (error) {
      console.error('Failed to load plugins', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshPlugins();
  }, [tenantId]);

  const getPluginByType = (type: string) => {
    return plugins.filter(p => p.type === type);
  };

  return (
    <PluginContext.Provider value={{ plugins, isLoading, refreshPlugins, getPluginByType }}>
      {children}
    </PluginContext.Provider>
  );
}

export function usePlugins() {
  const context = useContext(PluginContext);
  if (context === undefined) {
    throw new Error('usePlugins must be used within a PluginProvider');
  }
  return context;
}

export function usePluginsOptional() {
  return useContext(PluginContext);
}
