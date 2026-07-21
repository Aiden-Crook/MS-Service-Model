import React from 'react';
import { Switch } from '@/components/ui/switch';
import { FormField } from '@/types/form-builder';

interface RichTextConfigurationProps {
  field: FormField;
  onUpdate: (updates: Partial<FormField>) => void;
}

export function RichTextConfiguration({ field, onUpdate }: RichTextConfigurationProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <label htmlFor="showToolbar" className="text-sm font-medium text-gray-700">
          Show Toolbar
        </label>
        <Switch
          id="showToolbar"
          checked={field.properties?.showToolbar !== false}
          onCheckedChange={(checked) => onUpdate({
            properties: { ...field.properties, showToolbar: checked }
          })}
        />
      </div>
      
      <div>
         <label className="block text-sm font-medium text-gray-700 mb-2">Min Height</label>
         <select
            value={field.properties?.minHeight || '200px'}
            onChange={(e) => onUpdate({
              properties: { ...field.properties, minHeight: e.target.value }
            })}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="100px">Small (100px)</option>
            <option value="200px">Medium (200px)</option>
            <option value="300px">Large (300px)</option>
            <option value="400px">Extra Large (400px)</option>
          </select>
      </div>
    </div>
  );
}
