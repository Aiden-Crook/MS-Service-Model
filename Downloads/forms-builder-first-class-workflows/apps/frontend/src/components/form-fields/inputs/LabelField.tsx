import React from 'react';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { cn } from '@/lib/utils';
import { sanitizeFormHtml } from '@/lib/sanitize-html';

export const LabelField: React.FC<FieldComponentProps> = (props) => {
  const { field, commonProps } = useFieldProps(props);

  // Support 'text' property from SmartIQ or fallback to label
  const content = field.properties?.text || field.label || '';

  const sanitizedContent = typeof window !== 'undefined'
    ? sanitizeFormHtml(content)
    : content;

  return (
    <div 
      className={cn("text-base py-2 prose prose-sm max-w-none dark:prose-invert", commonProps.className)}
      dangerouslySetInnerHTML={{ __html: sanitizedContent }}
    />
  );
};
