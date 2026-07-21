import React from 'react';
import { FormSchema, FormField, FormSection, FormColumn, FormPage } from '@/types/form-builder';
import { AlertTriangle, CheckCircle, AlertCircle, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n-context';
import { ScrollArea } from '@/components/ui/scroll-area';

interface AccessibilityCheckerProps {
  schema: FormSchema;
  onSelectField: (fieldId: string) => void;
}

type IssueType = 'error' | 'warning' | 'info';

interface A11yIssue {
  id: string;
  type: IssueType;
  message: string;
  elementId?: string;
  elementName?: string;
  elementType: 'field' | 'page' | 'form';
}

export function AccessibilityChecker({ schema, onSelectField }: AccessibilityCheckerProps) {
  const { t } = useI18n();

  const issues: A11yIssue[] = React.useMemo(() => {
    const list: A11yIssue[] = [];

    // Check Form Title
    if (!schema.name || schema.name === 'Untitled Form') {
      list.push({
        id: 'form-name',
        type: 'error',
        message: 'Form should have a descriptive name',
        elementType: 'form'
      });
    }

    schema.pages.forEach((page, pageIndex) => {
      // Check Page Title
      if (!page.title) {
        list.push({
          id: `page-${page.id}-title`,
          type: 'warning',
          message: `Page ${pageIndex + 1} is missing a title`,
          elementId: page.id,
          elementType: 'page'
        });
      }

      page.sections.forEach(section => {
        section.columns.forEach(column => {
          column.fields.forEach(field => {
            // Check Field Label
            if (!field.label && !field.properties?.hideLabel) {
              list.push({
                id: `field-${field.id}-label`,
                type: 'error',
                message: 'Field is missing a label',
                elementId: field.id,
                elementName: field.name,
                elementType: 'field'
              });
            }

            // Check Placeholder/Help Text for inputs
            if (['text', 'email', 'number', 'textarea'].includes(field.type)) {
               if (!field.helpText && !field.placeholder) {
                  list.push({
                    id: `field-${field.id}-help`,
                    type: 'info',
                    message: 'Consider adding help text or placeholder for better usability',
                    elementId: field.id,
                    elementName: field.name,
                    elementType: 'field'
                  });
               }
            }

            // Check Color Contrast (Mock check if we had color values)
            // if (field.customCss && hasContrastIssue(field.customCss)) ...
          });
        });
      });
    });

    return list;
  }, [schema]);

  const errorCount = issues.filter(i => i.type === 'error').length;
  const warningCount = issues.filter(i => i.type === 'warning').length;
  const infoCount = issues.filter(i => i.type === 'info').length;

  return (
    <div className="flex flex-col h-full bg-white border-l border-gray-200 w-[320px]">
      <div className="p-4 border-b border-gray-200 bg-gray-50">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <CheckCircle className="h-5 w-5 text-green-600" />
          Accessibility Check
        </h2>
        <div className="flex gap-4 mt-2 text-sm text-gray-600">
          <span className="flex items-center gap-1"><AlertCircle className="h-3 w-3 text-red-500" /> {errorCount} Errors</span>
          <span className="flex items-center gap-1"><AlertTriangle className="h-3 w-3 text-yellow-500" /> {warningCount} Warnings</span>
        </div>
      </div>

      <ScrollArea className="flex-1 p-4">
        {issues.length === 0 ? (
          <div className="text-center py-10 text-gray-500">
            <CheckCircle className="h-12 w-12 mx-auto text-green-500 mb-3" />
            <p className="font-medium">No accessibility issues found!</p>
            <p className="text-sm mt-1">Great job making your form inclusive.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {issues.map(issue => (
              <div 
                key={issue.id}
                onClick={() => issue.elementId && onSelectField(issue.elementId)}
                className={cn(
                  "p-3 rounded-lg border cursor-pointer transition-all hover:shadow-sm",
                  issue.type === 'error' && "border-red-200 bg-red-50 hover:bg-red-100",
                  issue.type === 'warning' && "border-yellow-200 bg-yellow-50 hover:bg-yellow-100",
                  issue.type === 'info' && "border-blue-200 bg-blue-50 hover:bg-blue-100"
                )}
              >
                <div className="flex items-start gap-2">
                  {issue.type === 'error' && <AlertCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />}
                  {issue.type === 'warning' && <AlertTriangle className="h-4 w-4 text-yellow-500 mt-0.5 shrink-0" />}
                  {issue.type === 'info' && <Info className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />}
                  <div>
                    <p className={cn(
                      "text-sm font-medium",
                      issue.type === 'error' && "text-red-900",
                      issue.type === 'warning' && "text-yellow-900",
                      issue.type === 'info' && "text-blue-900"
                    )}>
                      {issue.message}
                    </p>
                    {issue.elementName && (
                      <p className="text-xs opacity-80 mt-1">
                        Field: <span className="font-semibold">{issue.elementName}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
