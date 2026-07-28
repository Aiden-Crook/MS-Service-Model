import React, { useState, useEffect } from 'react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { ChevronDown } from 'lucide-react';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { cn } from '@/lib/utils';
import { sanitizeFormHtml } from '@/lib/sanitize-html';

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
           <Button variant="ghost" size="sm" className="w-full h-auto flex items-center justify-between gap-2 p-2 whitespace-normal text-left border rounded-md">
              <span className="flex-1 min-w-0 break-words" dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(label || '') }} />
              <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform duration-200", isOpen && "rotate-180")} />
           </Button>
         </CollapsibleTrigger>
         <CollapsibleContent className="p-2 border border-t-0 rounded-b-md">
            <div dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(helpText || "Content goes here") }} />
         </CollapsibleContent>
      </Collapsible>
    </div>
  );
};
