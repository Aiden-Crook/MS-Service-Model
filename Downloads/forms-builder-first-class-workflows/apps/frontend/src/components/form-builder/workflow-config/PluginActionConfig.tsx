import React from 'react';
import { WorkflowAction } from '@/types/form-builder';
import { Plugin } from '@/lib/plugin-service';
import { PluginConfigForm } from '@/components/plugin/PluginConfigForm';

interface PluginActionConfigProps {
  action: WorkflowAction;
  onChange: (updates: Partial<WorkflowAction>) => void;
  plugin: Plugin;
}

export function PluginActionConfig({ action, onChange, plugin }: PluginActionConfigProps) {
  const config = action.config.pluginConfig || {};

  const handleConfigChange = (key: string, value: any) => {
    onChange({
      config: {
        ...action.config,
        pluginConfig: {
          ...config,
          [key]: value
        }
      }
    });
  };

  const handleJsonChange = (newConfig: Record<string, any>) => {
    onChange({
      config: {
        ...action.config,
        pluginConfig: newConfig
      }
    });
  };

  return (
    <div className="space-y-4 border rounded-md p-4 bg-gray-50">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-sm font-semibold text-gray-900">Plugin Configuration</span>
        <span className="text-xs text-blue-600 bg-blue-100 px-2 py-0.5 rounded-full">
          {plugin.version}
        </span>
      </div>
      
      <p className="text-xs text-gray-500 mb-4">
        {plugin.description || `Configure ${plugin.name} settings below.`}
      </p>

      <PluginConfigForm 
        plugin={plugin} 
        config={config} 
        onChange={handleConfigChange}
        onJsonChange={handleJsonChange}
      />
    </div>
  );
}
