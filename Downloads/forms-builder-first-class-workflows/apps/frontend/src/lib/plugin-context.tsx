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
  const { user } = useAuth();

  const refreshPlugins = async () => {
    if (!user?.organizationId) return;
    
    try {
      setIsLoading(true);
      // In a real app, we might filter by "enabled" plugins only for the builder
      const data = await pluginApi.getAll(user.organizationId);
      // Filter only enabled plugins if we had that info in the list response easily
      // For now, assume all returned are available/enabled or filter client side
      setPlugins(data);
    } catch (error) {
      console.error('Failed to load plugins', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshPlugins();
  }, [user?.organizationId]);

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
