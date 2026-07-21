import React, { useState } from 'react';
import { Label } from '@/components/ui/label';
import { InputWithVariables } from '../InputWithVariables';
import { ActionConfigProps } from './types';
import { Checkbox } from '@/components/ui/checkbox';
import { useFormBuilder } from '@/lib/form-builder-context';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function ApprovalRequestConfig({ action, onChange, variables }: ActionConfigProps) {
  const { state } = useFormBuilder();
  const pages = state.schema.pages;
  const [expandedPages, setExpandedPages] = useState<string[]>([]);

  const updateConfig = (key: string, value: any) => {
    onChange({
      ...action,
      config: {
        ...action.config,
        [key]: value
      }
    });
  };

  const handlePageToggle = (pageId: string) => {
    const currentPages = action.config.visiblePages || [];
    const newPages = currentPages.includes(pageId)
      ? currentPages.filter((id: string) => id !== pageId)
      : [...currentPages, pageId];
    updateConfig('visiblePages', newPages);
  };

  const handleFieldToggle = (fieldId: string) => {
    const currentFields = action.config.visibleFieldIds || [];
    const newFields = currentFields.includes(fieldId)
      ? currentFields.filter((id: string) => id !== fieldId)
      : [...currentFields, fieldId];
    updateConfig('visibleFieldIds', newFields);
  };

  const togglePageExpand = (pageId: string) => {
    setExpandedPages(prev => 
      prev.includes(pageId) 
        ? prev.filter(id => id !== pageId) 
        : [...prev, pageId]
    );
  };

  return (
    <div className="space-y-4">
      <div className="p-3 bg-blue-50 text-blue-800 rounded-md text-sm border border-blue-200">
        <p>
          This action creates an approval request and generates an approval token.
        </p>
        <p className="mt-2">
          <strong>Next steps:</strong>
        </p>
        <ol className="list-decimal list-inside mt-1 space-y-1">
          <li>Add a <strong>Send Email</strong> action to notify the assignee. Use <code>{`{{approval_link}}`}</code> variable.</li>
          <li>Add a <strong>Wait for Approval</strong> action to pause the workflow until approved.</li>
        </ol>
      </div>

      <div className="grid gap-2">
        <Label>Assignee Email</Label>
        <InputWithVariables
          value={action.config.assigneeEmail || ''}
          onChange={(val) => updateConfig('assigneeEmail', val)}
          variables={variables}
          placeholder="{{user.email}} or manager@example.com"
        />
      </div>

      <div className="grid gap-2">
        <Label>Visible Content</Label>
        <p className="text-xs text-gray-500">Select the pages and fields that the approver should see.</p>
        <div className="space-y-2 border rounded-md p-3 bg-white max-h-80 overflow-y-auto">
          {pages.map((page, index) => (
            <div key={page.id} className="space-y-1">
              <div className="flex items-center space-x-2">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="h-6 w-6 p-0"
                  onClick={() => togglePageExpand(page.id)}
                >
                  {expandedPages.includes(page.id) ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                </Button>
                <Checkbox 
                  id={`page-${page.id}`} 
                  checked={(action.config.visiblePages || []).includes(page.id)}
                  onCheckedChange={() => handlePageToggle(page.id)}
                />
                <Label htmlFor={`page-${page.id}`} className="text-sm font-normal cursor-pointer font-medium">
                  {page.title || `Page ${index + 1}`}
                </Label>
              </div>
              
              {expandedPages.includes(page.id) && (
                <div className="ml-10 space-y-2 mt-2 border-l-2 border-gray-100 pl-2">
                  {page.sections.map(section => (
                    <div key={section.id} className="space-y-2">
                      {section.columns.map(column => (
                        <div key={column.id} className="space-y-1">
                          {column.fields.map(field => (
                            <div key={field.id} className="flex items-center space-x-2">
                              <Checkbox 
                                id={`field-${field.id}`}
                                checked={!(action.config.visibleFieldIds) || (action.config.visibleFieldIds || []).includes(field.id)}
                                onCheckedChange={() => handleFieldToggle(field.id)}
                              />
                              <Label htmlFor={`field-${field.id}`} className="text-sm text-gray-600 cursor-pointer">
                                {field.label || field.name}
                              </Label>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-400">Note: Unchecked fields will be hidden from the approver. If no fields are selected for a visible page, all fields on that page are shown by default.</p>
      </div>
    </div>
  );
}
