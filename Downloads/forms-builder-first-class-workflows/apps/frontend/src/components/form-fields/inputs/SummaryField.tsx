'use client';

import React, { useMemo } from 'react';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { cn } from '@/lib/utils';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { checkConditions } from '@/lib/condition-utils';
import { sanitizeFormHtml } from '@/lib/sanitize-html';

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
    // A field whose condition currently hides it is never relevant here, regardless of
    // required/answered status. Beyond that, only surface signal worth reviewing: an
    // answer that was actually given, or a required question still missing one - an
    // optional question nobody answered isn't worth a row.
    return summaryData.filter(item => item.isVisible && (item.status === 'answered' || item.required));
  }, [summaryData]);

  // Jumps the visitor to the actual field on the form - each field's public wrapper
  // carries a matching id (see PublicFormField), so this needs no prop-drilling or
  // shared state, just a direct DOM lookup at click time.
  const scrollToField = (fieldId: string) => {
    const el = document.getElementById(`form-field-${fieldId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const focusable = el.querySelector<HTMLElement>('input, select, textarea, button, [tabindex]');
    // Slight delay so focus doesn't fight the smooth-scroll's own scroll position.
    setTimeout(() => focusable?.focus(), 400);
  };

  const renderValue = (item: (typeof summaryData)[number]) => {
    if (item.status !== 'answered') {
      return <span className="italic text-orange-600">No answer provided</span>;
    }
    if (typeof item.value === 'string' || typeof item.value === 'number') {
      return <span dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(String(item.value)) }} />;
    }
    if (Array.isArray(item.value)) {
      return <span>{item.value.length} item{item.value.length === 1 ? '' : 's'} selected</span>;
    }
    return <span>Value provided</span>;
  };

  if (isPreview) {
    return (
      <div className={cn("space-y-3", commonProps.className)}>
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-blue-600" />
          <span className="text-sm font-medium text-blue-900">Form Summary Preview</span>
        </div>

        <div className="rounded-lg border border-gray-200 divide-y divide-gray-100 overflow-hidden opacity-70">
          {summaryData.slice(0, 5).map((item) => (
            <div key={item.id} className="grid grid-cols-2 gap-4 px-4 py-3 bg-white">
              <span
                className="text-sm font-medium text-gray-700 truncate"
                dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(item.label || '') }}
              />
              <span className="text-sm text-gray-400 italic">Preview Mode</span>
            </div>
          ))}
          {summaryData.length > 5 && (
            <div className="text-center text-xs text-gray-400 py-2 bg-white">
              + {summaryData.length - 5} more fields...
            </div>
          )}
          {summaryData.length === 0 && (
            <div className="text-center py-4 text-gray-400 italic bg-white">
              Add fields to see them summarized here.
            </div>
          )}
        </div>
        <p className="text-xs text-gray-400">
          At submission time, only answered questions (and required questions still missing an answer) are shown.
        </p>
      </div>
    );
  }

  return (
    <div className={cn(commonProps.className)}>
      <div className="rounded-lg border border-gray-200 divide-y divide-gray-100 overflow-hidden">
        {visibleSummaryData.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => scrollToField(item.id)}
            className={cn(
              "w-full grid grid-cols-2 gap-4 px-4 py-3 text-left transition-colors hover:bg-blue-50/60 focus:outline-none focus:bg-blue-50/60",
              item.status !== 'answered' && "bg-orange-50/50 hover:bg-orange-100/60 focus:bg-orange-100/60"
            )}
            title="Click to go to this question"
          >
            <div className="flex items-start gap-2 text-sm font-medium text-gray-700">
              {item.status !== 'answered' && (
                <AlertCircle className="h-4 w-4 text-orange-500 mt-0.5 shrink-0" />
              )}
              <span dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(item.label || '') }} />
              {item.required && <span className="text-red-500">*</span>}
            </div>
            <div className="text-sm text-gray-900">
              {renderValue(item)}
            </div>
          </button>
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
