import React from 'react';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';

export const HiddenField: React.FC<FieldComponentProps> = (props) => {
  const { field, value, onChange, isPreview, commonProps } = useFieldProps(props);

  if (isPreview === undefined) {
    // Public View: Render hidden input
    return (
        <input 
            type="hidden" 
            name={field.name || field.id} 
            value={value || ''} 
        />
    );
  }

  // Builder View: Show that it's a hidden field
  return (
    <div className={cn("flex items-center p-3 bg-gray-100 border border-gray-300 border-dashed rounded-md text-gray-600", commonProps.className)}>
      <EyeOff className="h-5 w-5 mr-2" />
      <div className="flex-1">
          <span className="font-medium text-sm block">Hidden Field: {field.label}</span>
          <span className="text-xs text-muted-foreground block truncate">Value: {value || '(empty)'}</span>
      </div>
    </div>
  );
};
