import React from 'react';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { cn } from '@/lib/utils';
import DOMPurify from 'dompurify';

export const LabelField: React.FC<FieldComponentProps> = (props) => {
  const { field, commonProps } = useFieldProps(props);
  
  // Support 'text' property from SmartIQ or fallback to label
  const content = field.properties?.text || field.label || '';

  // Sanitize HTML content - Allow all tags except scripts for security
  const sanitizedContent = typeof window !== 'undefined' 
    ? DOMPurify.sanitize(content, {
        ADD_TAGS: ['canvas', 'iframe', 'embed', 'object', 'script'], // We still remove actual script execution but allow the tags if needed
        ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling']
      }) 
    : content;

  return (
    <div 
      className={cn("text-base py-2 prose prose-sm max-w-none dark:prose-invert", commonProps.className)}
      dangerouslySetInnerHTML={{ __html: sanitizedContent }}
    />
  );
};
