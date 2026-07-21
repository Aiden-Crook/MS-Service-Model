import React from 'react';
import { Plugin } from '@/lib/plugin-service';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface PluginConfigFormProps {
  plugin: Plugin;
  config: Record<string, any>;
  onChange: (key: string, value: any) => void;
  onJsonChange?: (newConfig: Record<string, any>) => void;
}

/**
 * Form component for configuring plugins with schema-driven or JSON-based editing.
 * Falls back to raw JSON editing when no config schema is defined.
 * @param plugin - Plugin object containing configuration schema and metadata
 * @param config - Current configuration values
 * @param onChange - Callback for individual field changes
 * @param onJsonChange - Optional callback for JSON-based configuration changes
 */
export function PluginConfigForm({ plugin, config, onChange, onJsonChange }: PluginConfigFormProps) {
  const { configSchema } = plugin;

  // If no schema is defined, fallback to raw JSON editing or warning
  if (!configSchema || !configSchema.properties) {
    if (!onJsonChange) {
      return (
        <div className="border border-yellow-200 bg-yellow-50 rounded-lg p-4 mt-6">
          <div className="flex items-center space-x-2 mb-4">
            <span className="text-sm font-medium text-yellow-900">Plugin Configuration</span>
          </div>
          <p className="text-xs text-yellow-700">
            This plugin does not have a configuration schema. Use the standard field properties.
          </p>
        </div>
      );
    }

    // Use state for local JSON editing
    const [jsonError, setJsonError] = React.useState<string | null>(null);
    const [localJson, setLocalJson] = React.useState(
      JSON.stringify(config, null, 2)
    );

    const handleJsonChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const newVal = e.target.value;
      setLocalJson(newVal);
      try {
        const parsed = JSON.parse(newVal);
        setJsonError(null);
        onJsonChange(parsed);
      } catch (err) {
        setJsonError((err as Error).message);
      }
    };

    return (
      <div className="space-y-4 border rounded-md p-4 bg-yellow-50/50">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-sm font-semibold text-yellow-900">Plugin Configuration</span>
          <span className="text-xs text-yellow-600 bg-yellow-100 px-2 py-0.5 rounded-full">
            {plugin.version}
          </span>
        </div>
        
        <p className="text-xs text-yellow-700 mb-4">
          Configure {plugin.name} settings below. No configuration schema found.
        </p>

        <div className="space-y-2">
          <Label>Configuration (JSON)</Label>
          <Textarea
            value={localJson}
            onChange={handleJsonChange}
            className={`font-mono text-xs ${jsonError ? 'border-red-500 focus:ring-red-500' : ''}`}
            rows={10}
          />
          {jsonError ? (
            <p className="text-[10px] text-red-500">{jsonError}</p>
          ) : (
            <p className="text-[10px] text-gray-500">
              Enter valid JSON configuration for this plugin.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {Object.entries(configSchema.properties).map(([key, prop]: [string, any]) => {
        const isRequired = configSchema.required?.includes(key);
        const value = config[key];

        return (
          <div key={key} className="space-y-2">
            <div className="flex justify-between">
              <Label className="text-sm font-medium">
                {prop.title || key}
                {isRequired && <span className="text-red-500 ml-1">*</span>}
              </Label>
            </div>
            
            {prop.type === 'string' && !prop.enum && (
              <Input
                value={value || ''}
                onChange={(e) => onChange(key, e.target.value)}
                placeholder={prop.description || ''}
                className="bg-white"
              />
            )}

            {prop.type === 'string' && prop.enum && (
              <Select
                value={value || ''}
                onValueChange={(val) => onChange(key, val)}
              >
                <SelectTrigger className="bg-white">
                  <SelectValue placeholder={prop.description || 'Select option'} />
                </SelectTrigger>
                <SelectContent>
                  {prop.enum.map((opt: string) => (
                    <SelectItem key={opt} value={opt}>
                      {opt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {prop.type === 'number' && (
              <Input
                type="number"
                value={value || ''}
                onChange={(e) => onChange(key, parseFloat(e.target.value))}
                placeholder={prop.description || ''}
                className="bg-white"
              />
            )}

            {prop.type === 'boolean' && (
              <div className="flex items-center space-x-2">
                <Switch
                  checked={value || false}
                  onCheckedChange={(checked) => onChange(key, checked)}
                />
                <span className="text-sm text-gray-500">{prop.description}</span>
              </div>
            )}

            {prop.description && prop.type !== 'boolean' && (
              <p className="text-xs text-gray-500">{prop.description}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
