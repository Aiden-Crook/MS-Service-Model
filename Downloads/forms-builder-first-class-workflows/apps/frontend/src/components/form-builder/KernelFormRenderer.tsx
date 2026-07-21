'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { FormSchema, FormSection, FormColumn, FormField } from '@/types/form-builder';
import { useFormKernel } from '@/lib/form-kernel-context';
import { PublicFormField } from './PublicFormField';
import { Button } from '@/components/ui/button';
import { CheckCircle, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getColumnStyle, groupColumnsByRow } from '@/utils/form-utils';

interface KernelFormRendererProps {
  schema: FormSchema;
  initialData?: Record<string, any>;
  readOnly?: boolean;
  onSubmit?: (data: Record<string, any>) => Promise<void>;
  submitLabel?: string;
  showSubmit?: boolean;
  language?: string;
}

export function KernelFormRenderer({
  schema,
  initialData = {},
  readOnly = false,
  onSubmit,
  submitLabel = 'Submit',
  showSubmit = false,
  language
}: KernelFormRendererProps) {
  const {
    setSchema,
    setSubmissionData,
    setReadOnly,
    setLanguage,
    updateField,
    getFieldState,
    validateForm,
    getRenderContext,
    kernel
  } = useFormKernel();

  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    setSchema(schema);
    setSubmissionData(initialData);
    setReadOnly(readOnly);
    setLanguage(language);
  }, [schema, initialData, readOnly, language, setSchema, setSubmissionData, setReadOnly, setLanguage]);

  const visiblePages = useMemo(() => {
    const renderContext = getRenderContext();
    if (!renderContext) return [];
    return kernel.getVisiblePages(renderContext.schema, renderContext.submissionData);
  }, [getRenderContext, kernel]);

  const currentPage = visiblePages[currentPageIndex];

  const handleFieldChange = (fieldId: string, value: any) => {
    updateField(fieldId, value);
  };

  const handleNext = () => {
    if (currentPageIndex < visiblePages.length - 1) {
      setCurrentPageIndex(prev => prev + 1);
      window.scrollTo(0, 0);
    }
  };

  const handlePrev = () => {
    if (currentPageIndex > 0) {
      setCurrentPageIndex(prev => prev - 1);
      window.scrollTo(0, 0);
    }
  };

  const handleSubmit = async () => {
    if (onSubmit) {
      setIsSubmitting(true);
      try {
        const renderContext = getRenderContext();
        if (!renderContext) return;
        await onSubmit(renderContext.submissionData);
      } catch (error) {
        console.error('Submission failed', error);
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  if (!currentPage) {
    return (
      <div className="text-center p-8 text-gray-500">
        No pages to display
      </div>
    );
  }

  return (
    <div className={cn('w-full max-w-4xl mx-auto', schema.settings?.customCss)}>
      {visiblePages.length > 1 && (
        <div className="mb-8">
          <div className="flex justify-between text-sm font-medium text-gray-500 mb-2">
            <span>Step {currentPageIndex + 1} of {visiblePages.length}</span>
            <span>{Math.round(((currentPageIndex + 1) / visiblePages.length) * 100)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2.5">
            <div
              className="bg-blue-600 h-2.5 rounded-full transition-all duration-300"
              style={{ width: `${((currentPageIndex + 1) / visiblePages.length) * 100}%` }}
            />
          </div>
        </div>
      )}

      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        {currentPage.title && (
          <h2 className="text-2xl font-bold text-gray-900 mb-6">
            {currentPage.title}
          </h2>
        )}

        {currentPage.sections.map((section: FormSection) => (
          <div key={section.id} className="space-y-6">
            {(section.title || section.description) && (
              <div className="mb-4">
                {section.title && (
                  <h3 className="text-lg font-semibold text-gray-900">
                    {section.title}
                  </h3>
                )}
                {section.description && (
                  <p className="text-gray-500">{section.description}</p>
                )}
              </div>
            )}

            <div
              className={cn(
                'grid gap-6 grid-cols-1',
                section.layout === 'two_col' && 'md:grid-cols-2',
                section.layout === 'three_col' && 'md:grid-cols-3'
              )}
            >
              {groupColumnsByRow(section.columns).map((rowGroup: { id: string; columns: FormColumn[] }, rowIndex: number) => (
                <React.Fragment key={rowIndex}>
                  {rowGroup.columns.map((column: FormColumn) => (
                    <div
                      key={column.id}
                      className="space-y-4 min-w-0"
                      style={getColumnStyle(column.width)}
                    >
                      {column.fields.map((field: FormField) => {
                        const fieldState = getFieldState(field.id);
                        if (!fieldState?.isVisible) return null;

                        return (
                          <PublicFormField
                            key={field.id}
                            field={fieldState.field}
                            value={fieldState.value}
                            onChange={(val) => handleFieldChange(field.id, val)}
                            onFieldChange={handleFieldChange}
                            submission={getRenderContext()?.submissionData || {}}
                            validationErrors={validationErrors[field.id]}
                            readOnly={fieldState.isDisabled}
                            language={language}
                            schema={schema}
                          />
                        );
                      })}
                    </div>
                  ))}
                </React.Fragment>
              ))}
            </div>
          </div>
        ))}
      </div>

      {!readOnly && (
        <div className="mt-8 flex justify-between pt-6 border-t">
          <Button
            variant="outline"
            onClick={handlePrev}
            disabled={currentPageIndex === 0}
            className={currentPageIndex === 0 ? 'invisible' : ''}
          >
            Previous
          </Button>

          {currentPageIndex === visiblePages.length - 1 ? (
            showSubmit && (
              <Button
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="bg-green-600 hover:bg-green-700"
              >
                {isSubmitting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle className="mr-2 h-4 w-4" />
                )}
                {submitLabel}
              </Button>
            )
          ) : (
            <Button onClick={handleNext}>Next</Button>
          )}
        </div>
      )}
    </div>
  );
}
