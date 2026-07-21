import React from 'react';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { MousePointerClick } from 'lucide-react';
import DOMPurify from 'dompurify';

const sanitizeConfig = {
  ADD_TAGS: ['canvas', 'iframe', 'embed', 'object', 'script'],
  ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling']
};

export const ButtonField: React.FC<FieldComponentProps> = (props) => {
  const { field, isPreview, commonProps } = useFieldProps(props);
  
  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    // In the future, this could trigger a workflow or script
    if (field.scripts?.onChange) { // Using onChange script slot for click action for now
       try {
         // eslint-disable-next-line no-new-func
         const fn = new Function('e', field.scripts.onChange);
         fn(e);
       } catch (err) {
         console.error('Error executing button script', err);
       }
    }
  };

  if (isPreview === false) { // Builder Edit Mode
      return (
          <div className="flex items-center justify-center p-4 border border-dashed border-gray-300 rounded bg-gray-50">
             <Button disabled variant="outline" className="pointer-events-none">
                 <MousePointerClick className="mr-2 h-4 w-4" />
                 <span dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(field.label || 'Button', sanitizeConfig) }} />
             </Button>
          </div>
      );
  }

  return (
    <div className={cn("flex", commonProps.className, 
        field.properties?.align === 'center' ? 'justify-center' : 
        field.properties?.align === 'right' ? 'justify-end' : 'justify-start'
    )}>
      <Button
        type="button"
        variant={field.properties?.variant || 'default'}
        size={field.properties?.size || 'default'}
        onClick={handleClick}
        className={cn(field.customCss)}
      >
        <span dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(field.label || '', sanitizeConfig) }} />
      </Button>
    </div>
  );
};
