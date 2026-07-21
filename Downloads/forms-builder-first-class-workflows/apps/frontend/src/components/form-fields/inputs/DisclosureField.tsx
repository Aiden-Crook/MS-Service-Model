import React, { useState, useEffect } from 'react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { ChevronDown } from 'lucide-react';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { cn } from '@/lib/utils';
import DOMPurify from 'dompurify';

const sanitizeConfig = {
  ADD_TAGS: ['canvas', 'iframe', 'embed', 'object', 'script'],
  ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling']
};

export const DisclosureField: React.FC<FieldComponentProps> = (props) => {
  const { field, label, helpText, commonProps } = useFieldProps(props);
  const defaultOpen = !!field.properties?.defaultOpen;
  
  // Use controlled state to ensure it reacts to property changes in the builder
  const [isOpen, setIsOpen] = useState(defaultOpen);

  // Sync state with defaultOpen property when it changes
  useEffect(() => {
    setIsOpen(defaultOpen);
  }, [defaultOpen]);

  return (
    <div style={commonProps.style}>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
         <CollapsibleTrigger asChild>
           <Button variant="ghost" size="sm" className="w-full flex justify-between p-2 border rounded-md">
              <span dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(label || '', sanitizeConfig) }} />
              <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", isOpen && "rotate-180")} />
           </Button>
         </CollapsibleTrigger>
         <CollapsibleContent className="p-2 border border-t-0 rounded-b-md">
            <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(helpText || "Content goes here", sanitizeConfig) }} />
         </CollapsibleContent>
      </Collapsible>
    </div>
  );
};
