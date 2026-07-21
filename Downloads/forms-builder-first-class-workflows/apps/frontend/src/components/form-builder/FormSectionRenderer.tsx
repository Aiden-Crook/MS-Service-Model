
import React from 'react';
import { FormSection, FormColumn, FormSchema } from '@/types/form-builder';
import { PublicFormFieldRHF } from './PublicFormFieldRHF';
import { groupColumnsByRow, getColumnStyle } from '@/utils/form-utils';
import { checkConditions } from '@/lib/condition-utils';
import { cn } from '@/lib/utils';

interface FormSectionRendererProps {
  section: FormSection;
  schema?: FormSchema;
  submission: Record<string, any>;
  readOnly?: boolean;
  language?: string;
}

export const FormSectionRenderer: React.FC<FormSectionRendererProps> = ({
  section,
  schema,
  submission,
  readOnly,
  language
}) => {
  const isVisible = (item: any) => {
    if (item.hidden) return false;
    if (!item.conditions || item.conditions.length === 0) return true;
    return checkConditions(item.conditions, submission);
  };

  return (
    <div className="space-y-6">
      {(section.title || section.description) && (
        <div className="mb-4">
          {section.title && <h3 className="text-lg font-semibold text-gray-900">{section.title}</h3>}
          {section.description && <p className="text-gray-500">{section.description}</p>}
        </div>
      )}
      
      <div 
        className={cn(
          "grid gap-6 grid-cols-1",
          section.layout === 'two_col' && "md:grid-cols-2",
          section.layout === 'three_col' && "md:grid-cols-3"
        )}
      >
        {groupColumnsByRow(section.columns).map((rowGroup, rowIndex) => (
          <React.Fragment key={rowIndex}>
            {rowGroup.columns.map((column: FormColumn) => (
              isVisible(column) && (
                <div 
                  key={column.id} 
                  className="space-y-4 min-w-0"
                >
                  {column.fields.map((field: any) => (
                    isVisible(field) && (
                      <PublicFormFieldRHF
                        key={field.id}
                        field={field}
                        readOnly={readOnly}
                        language={language}
                        schema={schema}
                        submission={submission}
                      />
                    )
                  ))}
                </div>
              )
            ))}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};
