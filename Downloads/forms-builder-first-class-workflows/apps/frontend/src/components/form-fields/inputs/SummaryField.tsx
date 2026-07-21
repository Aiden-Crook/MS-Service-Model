'use client';

import React, { useMemo } from 'react';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { cn } from '@/lib/utils';
import { CheckCircle2, Circle, AlertCircle } from 'lucide-react';
import { checkConditions } from '@/lib/condition-utils';
import DOMPurify from 'dompurify';

const sanitizeConfig = {
  ADD_TAGS: ['canvas', 'iframe', 'embed', 'object', 'script'],
  ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling']
};

export const SummaryField: React.FC<FieldComponentProps> = (props) => {
  const { field, schema, submission, isPreview, commonProps } = useFieldProps(props);

  const summaryData = useMemo(() => {
    if (!schema) return [];

    const items: { id: string; label: string; value: any; status: 'answered' | 'outstanding'; required: boolean; isVisible: boolean }[] = [];

    // Helper to traverse fields
    const traverseFields = (fields: any[]) => {
      fields.forEach(f => {
        // Skip layout fields and the summary field itself
        if (['divider', 'spacer', 'disclosure', 'summary', 'label'].includes(f.type)) {
          return;
        }

        // Handle nested containers like section/group/column if they appear in fields array
        if (f.fields && Array.isArray(f.fields)) {
          traverseFields(f.fields);
          return;
        }

        if (f.columns && Array.isArray(f.columns)) {
          f.columns.forEach((col: any) => {
            if (col.fields) traverseFields(col.fields);
          });
          return;
        }

        // In canvas/preview mode, submission might be undefined or empty.
        // We want to show all fields in the summary regardless of visibility logic if we're in the canvas
        // unless it's explicitly marked as hidden in properties.
        const val = submission ? (submission[f.id] ?? submission[f.name]) : undefined;
        const isAnswered = val !== undefined && val !== null && val !== '' && (Array.isArray(val) ? val.length > 0 : true);
        
        // Visibility check
        let isVisible = true;
        if (f.hidden) {
          isVisible = false;
        } else if (!isPreview && f.conditions && f.conditions.length > 0 && submission) {
          // Only check conditions in live mode, not in canvas/preview
          isVisible = checkConditions(f.conditions, submission, schema);
        }

        items.push({
          id: f.id,
          label: f.label || f.name,
          value: val,
          status: isAnswered ? 'answered' : 'outstanding',
          required: f.required,
          isVisible
        });
      });
    };

    schema.pages.forEach(page => {
      if (page.sections) {
        page.sections.forEach(section => {
          if (section.columns) {
            section.columns.forEach(column => {
              if (column.fields) {
                traverseFields(column.fields);
              }
            });
          }
        });
      }
    });

    return items;
  }, [schema, submission]);

  const visibleSummaryData = useMemo(() => {
    return summaryData.filter(item => item.isVisible);
  }, [summaryData]);

  if (isPreview) {
    return (
      <div className={cn("space-y-4", commonProps.className)}>
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-center gap-2 mb-2">
          <CheckCircle2 className="h-5 w-5 text-blue-600" />
          <span className="text-sm font-medium text-blue-900">Form Summary Preview</span>
        </div>
        
        <div className="grid gap-3 opacity-70">
          {visibleSummaryData.slice(0, 5).map((item) => (
            <div 
              key={item.id} 
              className="flex items-start p-3 rounded-lg border border-gray-200 bg-white"
            >
              <div className="mt-0.5 mr-3">
                <Circle className="h-5 w-5 text-gray-300" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-baseline mb-1">
                  <span 
                    className="text-sm font-medium text-gray-900 truncate"
                    dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(item.label || '', sanitizeConfig) }}
                  />
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded text-gray-500 bg-gray-100">
                    Outstanding
                  </span>
                </div>
                <div className="text-sm text-gray-400 italic">
                  Preview Mode
                </div>
              </div>
            </div>
          ))}
          {visibleSummaryData.length > 5 && (
            <div className="text-center text-xs text-gray-400 py-1">
              + {visibleSummaryData.length - 5} more fields...
            </div>
          )}
          {visibleSummaryData.length === 0 && (
            <div className="text-center py-4 text-gray-400 italic border border-dashed rounded-lg">
              Add fields to see them summarized here.
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("space-y-4", commonProps.className)}>
      <div className="grid gap-3">
        {visibleSummaryData.map((item) => (
          <div 
            key={item.id} 
            className={cn(
              "flex items-start p-3 rounded-lg border transition-colors",
              item.status === 'answered' ? "bg-green-50/50 border-green-100" : "bg-orange-50/50 border-orange-100"
            )}
          >
            <div className="mt-0.5 mr-3">
              {item.status === 'answered' ? (
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              ) : (
                item.required ? (
                  <AlertCircle className="h-5 w-5 text-orange-600" />
                ) : (
                  <Circle className="h-5 w-5 text-gray-300" />
                )
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex justify-between items-baseline mb-1">
                <span 
                  className="text-sm font-medium text-gray-900 truncate"
                  dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(item.label || '', sanitizeConfig) }}
                />
                {item.required && <span className="text-red-500 ml-1">*</span>}
                <span className={cn(
                  "text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded",
                  item.status === 'answered' ? "text-green-700 bg-green-100" : "text-orange-700 bg-orange-100"
                )}>
                  {item.status === 'answered' ? 'Answered' : 'Outstanding'}
                </span>
              </div>
              <div className="text-sm text-gray-600 truncate">
                {item.status === 'answered' ? (
                  typeof item.value === 'string' || typeof item.value === 'number' 
                    ? <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(String(item.value), sanitizeConfig) }} />
                    : Array.isArray(item.value) 
                      ? `${item.value.length} items selected`
                      : 'Value provided'
                ) : (
                  <span className="italic text-gray-400">No answer provided</span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      
      {visibleSummaryData.length === 0 && (
        <div className="text-center py-8 text-gray-500 italic border rounded-lg">
          No fields found to summarize.
        </div>
      )}
    </div>
  );
};
