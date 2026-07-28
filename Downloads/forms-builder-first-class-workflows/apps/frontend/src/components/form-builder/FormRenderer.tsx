import React, { useState, useEffect, useRef, useMemo } from 'react';
import { FormSchema, FormSubmission, FormColumn } from '@/types/form-builder';
import { PublicFormField } from './PublicFormField';
import { checkConditions } from '@/lib/condition-utils';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle, Loader2, Globe } from 'lucide-react';
import { getColumnStyle, groupColumnsByRow, evaluateExpression, substituteVariables } from '@/utils/form-utils';
import { useFeatures } from '@/hooks/useFeatures';

interface FormRendererProps {
  schema: FormSchema;
  initialData?: Record<string, any>;
  readOnly?: boolean;
  onSubmit?: (data: Record<string, any>) => Promise<void>;
  onChange?: (data: Record<string, any>) => void;
  submitLabel?: string;
  showSubmit?: boolean;
}

export function FormRenderer({
  schema,
  initialData = {},
  readOnly = false,
  onSubmit,
  onChange,
  submitLabel = "Submit",
  showSubmit = false
}: FormRendererProps) {
  const { logUsage } = useFeatures();
  const [submission, setSubmission] = useState<Record<string, any>>(initialData);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string[]>>({});
  const [language, setLanguage] = useState<string | undefined>(undefined);
  
  // Track auto-filled defaults
  const autoFilledDefaultsRef = useRef<Record<string, any>>({});
  
  // Handle Calculations & Dynamic Default Values
  useEffect(() => {
    const updates: Record<string, any> = {};
    let hasUpdates = false;

    schema.pages.forEach(page => {
      page.sections.forEach(section => {
        section.columns.forEach(column => {
          column.fields.forEach(field => {
            // 1. Calculated Values
            if (field.logic?.calculatedValue) {
              try {
                const calculated = evaluateExpression(field.logic.calculatedValue, submission);
                if (calculated !== null && calculated !== undefined && submission[field.name] !== calculated) {
                   // eslint-disable-next-line eqeqeq
                   if (submission[field.name] != calculated) {
                      updates[field.name] = calculated;
                      hasUpdates = true;
                   }
                }
              } catch (e) { }
            }

            // 2. Dynamic Default Values
            const defaultValue = field.defaultValue || field.logic?.defaultValue;

            if (defaultValue && typeof defaultValue === 'string' && defaultValue.includes('{{')) {
                const substituted = substituteVariables(defaultValue, submission);
                const currentValue = submission[field.name];
                const lastAutoValue = autoFilledDefaultsRef.current[field.name];

                if (
                    currentValue === undefined || 
                    currentValue === '' || 
                    currentValue === lastAutoValue || 
                    currentValue === defaultValue
                ) {
                    if (currentValue !== substituted) {
                        updates[field.name] = substituted;
                        autoFilledDefaultsRef.current[field.name] = substituted;
                        hasUpdates = true;
                    }
                }
            }
          });
        });
      });
    });

    if (hasUpdates) {
      setSubmission(prev => ({ ...prev, ...updates }));
    }
  }, [submission, schema]);

  const pages = schema.pages || [];
  const visiblePages = useMemo(() => pages.filter(p => !p.hidden), [pages]);
  const currentPage = visiblePages[currentPageIndex];

  // Available languages
  const availableLanguages = schema.translations ? Object.keys(schema.translations) : [];

  // Logic to check if a field is visible based on conditions
  const isFieldVisible = (field: any) => {
    if (!field.conditions || field.conditions.length === 0) return true;
    return checkConditions(field.conditions, submission);
  };

  // Update submission data
  const handleFieldChange = (fieldId: string, value: any) => {
    if (readOnly) return;
    setSubmission(prev => {
      const next = { ...prev, [fieldId]: value };
      onChange?.(next);
      return next;
    });
  };

  // Handle page navigation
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

  // Handle form submission
  const handleSubmit = async () => {
    if (onSubmit) {
      setIsSubmitting(true);
      try {
        await onSubmit(submission);
        logUsage('form-submission', 'submit', { 
          formId: schema.id,
          fieldsCount: Object.keys(submission).length
        });
      } catch (error) {
        console.error('Submission failed', error);
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  if (!currentPage) {
    return <div className="text-center p-8 text-gray-500">No pages to display</div>;
  }

  return (
    <div className={cn("w-full max-w-4xl mx-auto", schema.settings?.customCss)}>
      {/* Form Header if needed - Language picker removed */}

      
      {/* Page Progress */}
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
            ></div>
          </div>
        </div>
      )}

      {/* Page Content */}
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        {currentPage.title && (
          <h2 className="text-2xl font-bold text-gray-900 mb-6">{currentPage.title}</h2>
        )}
        
        {currentPage.sections.map((section) => (
          <div key={section.id} className="space-y-6">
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
                             <div 
                                key={column.id} 
                                className="space-y-4 min-w-0"
                             >
                                {column.fields.map((field: any) => (
                                    isFieldVisible(field) && (
                                        <div key={field.id}>
                                            <PublicFormField
                                                field={field}
                                                value={submission[field.name]}
                                                onChange={(val) => handleFieldChange(field.name, val)}
                                                onFieldChange={handleFieldChange}
                                                submission={submission}
                                                validationErrors={validationErrors[field.name]}
                                                readOnly={readOnly}
                                                language={language}
                                                schema={schema}
                                            />
                                        </div>
                                    )
                                ))}
                             </div>
                        ))}
                    </React.Fragment>
                ))}
            </div>
          </div>
        ))}
      </div>

      {/* Navigation / Submit Buttons */}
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
                <Button onClick={handleSubmit} disabled={isSubmitting} className="bg-green-600 hover:bg-green-700">
                {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />}
                {submitLabel}
                </Button>
             )
          ) : (
            <Button onClick={handleNext}>
              Next
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
