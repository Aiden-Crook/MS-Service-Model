import React from 'react';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { cn } from '@/lib/utils';

export const SpacerField: React.FC<FieldComponentProps> = (props) => {
  const { field, commonProps, isPreview } = useFieldProps(props);
  const isBuilderEdit = isPreview === false;

  return (
    <div 
      style={{ 
        height: field.properties?.height ? `${field.properties.height}px` : '32px',
        width: field.properties?.width || '100%'
      }} 
      className={cn(
        "w-full",
        isBuilderEdit ? "bg-gray-100 border border-dashed border-gray-300 flex items-center justify-center text-xs text-gray-400" : "bg-transparent",
        commonProps.className
      )}
    >
      {isBuilderEdit && <span>Spacer ({field.properties?.height || 32}px)</span>}
    </div>
  );
};
