import React from 'react';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { cn } from '@/lib/utils';

export const DividerField: React.FC<FieldComponentProps> = (props) => {
  const { field, commonProps } = useFieldProps(props);
  return (
    <div 
      className={cn("border-t border-border my-2", commonProps.className)} 
      style={{ width: field.properties?.width || '100%' }}
    />
  );
};
