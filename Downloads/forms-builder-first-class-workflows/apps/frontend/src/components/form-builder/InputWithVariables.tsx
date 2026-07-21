import React, { useState } from 'react';
import { Variable, Calculator, Braces } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useI18n } from '@/lib/i18n-context';

export function InputWithVariables({ 
  value, 
  onChange, 
  variables, 
  placeholder, 
  className,
  multiline = false,
  type = 'text',
  insertFormat = 'template'
}: { 
  value: string; 
  onChange: (value: string) => void; 
  variables: any[]; 
  placeholder?: string; 
  className?: string;
  multiline?: boolean;
  type?: string;
  insertFormat?: 'template' | 'js';
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const inputRef = React.useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  const EXPRESSIONS = [
    { name: 'formatDate(date, "MM/DD/YYYY")', label: t('format_date_label'), description: t('format_date_desc') },
    { name: 'concat(str1, str2)', label: t('concat_label'), description: t('concat_desc') },
    { name: 'uppercase(str)', label: t('uppercase_label'), description: t('uppercase_desc') },
    { name: 'lowercase(str)', label: t('lowercase_label'), description: t('lowercase_desc') },
    { name: 'add(num1, num2)', label: t('add_label'), description: t('add_desc') },
    { name: 'subtract(num1, num2)', label: t('subtract_label'), description: t('subtract_desc') },
    { name: 'multiply(num1, num2)', label: t('multiply_label'), description: t('multiply_desc') },
    { name: 'divide(num1, num2)', label: t('divide_label'), description: t('divide_desc') },
    { name: 'if(condition, trueVal, falseVal)', label: t('if_else_label'), description: t('if_else_desc') },
    { name: 'now()', label: t('current_date_time_label'), description: t('current_date_time_desc') },
  ];

  const handleInsert = (variable: any) => {
    let textToInsert = '';

    if (typeof variable === 'string') {
        // Legacy/Simple string case (formulas)
        textToInsert = variable; 
        // Formulas usually need to be inserted as is, but if we are in template mode, maybe wrapped?
        // The existing code wrapped everything in {{ }} if it came from handleInsert(text).
        // But formulas like "formatDate(...)" should probably be {{ formatDate(...) }} in template mode.
        // In JS mode, they might just be formatDate(...) if the function is available in scope.
        // But let's assume formulas are only for template mode for now, or handle appropriately.
        if (insertFormat === 'template' && !variable.startsWith('{{')) {
            textToInsert = `{{${variable}}}`;
        }
    } else {
        // Variable object case
        if (insertFormat === 'js') {
            if (variable.source === 'workflow') {
                textToInsert = `context.${variable.name}`;
            } else {
                textToInsert = `data.${variable.name}`;
            }
        } else {
            // Template mode
            if (variable.source === 'workflow') {
                 textToInsert = `{{variables.${variable.name}}}`;
            } else {
                 textToInsert = `{{${variable.name}}}`;
            }
        }
    }

    const input = inputRef.current;
    
    if (input) {
      const start = input.selectionStart || 0;
      const end = input.selectionEnd || 0;
      const currentValue = value || '';
      const newValue = currentValue.substring(0, start) + textToInsert + currentValue.substring(end);
      
      onChange(newValue);
      
      // Restore focus and cursor position after state update
      setTimeout(() => {
        input.focus();
        const newCursorPos = start + textToInsert.length;
        input.setSelectionRange(newCursorPos, newCursorPos);
      }, 0);
    } else {
      const newValue = (value || '') + textToInsert;
      onChange(newValue);
    }
    setOpen(false);
  };

  const InputComponent = multiline ? 'textarea' : 'input';

  return (
    <div className="relative flex items-center gap-2">
      <InputComponent
        ref={inputRef as any}
        placeholder={placeholder}
        className={cn("block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm p-2 border", className)}
        value={value || ''}
        onChange={(e: any) => onChange(e.target.value)}
        {...(multiline ? { rows: 3 } : { type })}
      />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="icon" className="h-9 w-9 shrink-0" title="Insert Variable">
            <Braces className="h-4 w-4 text-gray-500" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0" align="end">
          <Tabs defaultValue="variables" className="w-full">
            <TabsList className="w-full grid grid-cols-2 rounded-none border-b">
              <TabsTrigger value="variables">Variables</TabsTrigger>
              <TabsTrigger value="formulas">Formulas</TabsTrigger>
            </TabsList>
            
            <TabsContent value="variables" className="max-h-60 overflow-y-auto p-2">
              <div className="text-xs font-semibold text-gray-500 mb-2 px-1">Insert Variable</div>
              <div className="space-y-1">
                {variables.map(v => (
                  <button
                    key={v.id}
                    onClick={() => handleInsert(v)}
                    className="w-full text-left px-2 py-1.5 text-sm hover:bg-gray-100 rounded flex items-center gap-2 text-gray-700 group"
                  >
                    <div className="bg-blue-100 text-blue-700 text-[10px] px-1 rounded border border-blue-200 font-mono min-w-[80px] text-center shrink-0">
                      {v.name}
                    </div>
                    <span className="truncate text-xs text-gray-500 group-hover:text-gray-900">
                      {v.label || 'Variable'}
                    </span>
                  </button>
                ))}
                {variables.length === 0 && (
                  <div className="text-xs text-gray-400 px-2 py-1">No variables available</div>
                )}
              </div>
            </TabsContent>
            
            <TabsContent value="formulas" className="max-h-60 overflow-y-auto p-2">
              <div className="text-xs font-semibold text-gray-500 mb-2 px-1">Insert Formula</div>
              <div className="space-y-1">
                {EXPRESSIONS.map((exp, i) => (
                   <button
                    key={i}
                    onClick={() => handleInsert(exp.name)}
                    className="w-full text-left px-2 py-1.5 text-sm hover:bg-gray-100 rounded flex flex-col items-start gap-1 text-gray-700"
                  >
                    <div className="flex items-center gap-2 w-full">
                      <Calculator className="h-3 w-3 text-purple-500" />
                      <span className="font-mono text-xs font-medium">{exp.name}</span>
                    </div>
                    <span className="text-[10px] text-gray-500 pl-5">
                      {exp.description}
                    </span>
                  </button>
                ))}
              </div>
            </TabsContent>
          </Tabs>
        </PopoverContent>
      </Popover>
    </div>
  );
}
