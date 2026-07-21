'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useForm, FormProvider } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormSchema, FormColumn } from '@/types/form-builder';
import { PublicFormFieldRHF } from './PublicFormFieldRHF';
import { FormSectionRenderer } from './FormSectionRenderer';
import { generateZodSchema } from '@/lib/zod-schema-generator';
import { checkConditions } from '@/lib/condition-utils';
import { substituteVariables } from '@/utils/form-utils';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { CheckCircle, Loader2 } from 'lucide-react';
import { getColumnStyle, groupColumnsByRow } from '@/utils/form-utils';
import { DebugProvider } from './DebugContext';
import { FormLayout } from './FormLayout';

interface FormRendererProps {
  schema: FormSchema;
  initialData?: Record<string, any>;
  readOnly?: boolean;
  onSubmit?: (data: Record<string, any>) => Promise<void>;
  submitLabel?: string;
  showSubmit?: boolean;
}

export function FormRendererRHF({
  schema,
  initialData = {},
  readOnly = false,
  onSubmit,
  submitLabel = "Submit",
  showSubmit = false
}: FormRendererProps) {
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [language, setLanguage] = useState<string | undefined>(undefined);

  // Generate Zod Schema
  const zodSchema = useMemo(() => generateZodSchema(schema), [schema]);

  // Initialize Form
  const methods = useForm({
    resolver: zodResolver(zodSchema),
    defaultValues: initialData,
    mode: 'onBlur' // Validate on blur for better performance
  });

  const { handleSubmit, trigger, watch, setValue, getValues, formState: { isSubmitting: isFormSubmitting, errors } } = methods;
  
  // --- Dynamic Default Values Identification --- 
  
  // 1. Map Field Names to IDs for variable substitution
  const fieldNameToIdMap = useMemo(() => {
    const map: Record<string, string> = {};
    const traverse = (pages: any[]) => {
      pages.forEach(page => {
        page.sections.forEach((section: any) => {
          section.columns.forEach((column: any) => {
            column.fields.forEach((field: any) => {
              if (field.name) {
                map[field.name] = field.id;
              }
            });
          });
        });
      });
    };
    traverse(schema.pages || []);
    return map;
  }, [schema]);

  // 2. Identify fields with dynamic default values (containing {{...}}) AND check for cycles
  const dynamicFields = useMemo(() => {
    const fields: { id: string, defaultValue: string, dependencies: string[] }[] = [];
    const idMap = fieldNameToIdMap;
    
    // 1. Collect all dynamic fields and their dependencies
    const traverse = (pages: any[]) => {
      pages.forEach(page => {
        page.sections.forEach((section: any) => {
          section.columns.forEach((column: any) => {
            column.fields.forEach((field: any) => {
              if (field.properties?.defaultValue && 
                  typeof field.properties.defaultValue === 'string' && 
                  field.properties.defaultValue.includes('{{')) {
                
                // Extract dependencies
                const dependencies: string[] = [];
                const regex = /\{\{\s*([^}]+)\s*\}\}/g;
                let match;
                while ((match = regex.exec(field.properties.defaultValue)) !== null) {
                  const varName = match[1].trim();
                  const depId = idMap[varName];
                  if (depId) {
                    dependencies.push(depId);
                  }
                }
                
                fields.push({ 
                   id: field.id, 
                   defaultValue: field.properties.defaultValue,
                   dependencies
                });
              }
            });
          });
        });
      });
    };
    traverse(schema.pages || []);

    // 2. Cycle Detection
    const graph: Record<string, string[]> = {};
    fields.forEach(f => {
      graph[f.id] = f.dependencies;
    });

    const hasCycle = (node: string, visited: Set<string>, recursionStack: Set<string>): boolean => {
      visited.add(node);
      recursionStack.add(node);

      const deps = graph[node] || [];
      for (const dep of deps) {
        if (!graph[dep]) continue;

        if (!visited.has(dep)) {
          if (hasCycle(dep, visited, recursionStack)) return true;
        } else if (recursionStack.has(dep)) {
          return true;
        }
      }

      recursionStack.delete(node);
      return false;
    };

    const validFields: typeof fields = [];
    
    fields.forEach(field => {
      const visited = new Set<string>();
      const recursionStack = new Set<string>();
      
      if (hasCycle(field.id, visited, recursionStack)) {
        console.warn(`Circular dependency detected for field \${field.id}. Dynamic default value disabled.`);
      } else {
        validFields.push(field);
      }
    });

    return validFields;
  }, [schema, fieldNameToIdMap]);

  // --- Dependency Tracking & Watching ---

  // Optimization: Watch everything to ensure submission is an object, 
  // or watch specific fields and convert to object.
  // For now, let's watch everything to fix the immediate issue with checkConditions/substituteVariables
  const submission = watch(); 

  // --- Dynamic Default Values Execution --- 
  
  // Track last resolved values to prevent unnecessary updates/loops
  const lastResolvedValues = React.useRef<Record<string, string>>({});

  // Effect to update fields when dependencies change
  useEffect(() => {
    if (dynamicFields.length === 0) return;

    // Create data context: Name -> Value
    const dataContext: Record<string, any> = {};
    Object.entries(fieldNameToIdMap).forEach(([name, id]) => {
      const val = (submission as Record<string, any>)[id];
      // Only include if value is defined to avoid overriding with undefined
      if (val !== undefined) {
        dataContext[name] = val;
      }
    });

    dynamicFields.forEach(field => {
      // Resolve the new value
      const newValue = substituteVariables(field.defaultValue, dataContext);
      
      // Get the last resolved value for this field
      const lastResolved = lastResolvedValues.current[field.id];

      // Only update if the RESOLVED value has changed (meaning the source changed)
      if (newValue !== lastResolved) {
        // Check if current value in form is already newValue to avoid redundant sets
        const currentFormValue = getValues(field.id);
        if (currentFormValue !== newValue) {
          setValue(field.id, newValue, { 
            shouldValidate: true, 
            shouldDirty: true
          });
        }
        
        // Update the tracking ref
        lastResolvedValues.current[field.id] = newValue;
      }
    });
  }, [submission, dynamicFields, fieldNameToIdMap, setValue, getValues]);

  // --- End Dynamic Default Values Logic --- 

  const pages = schema.pages || [];
  const visiblePages = useMemo(() => {
    return pages.filter(p => {
      if (p.hidden) return false;
      if (!p.conditions || p.conditions.length === 0) return true;
      return checkConditions(p.conditions, submission);
    });
  }, [pages, submission]);
  
  const currentPage = visiblePages[currentPageIndex];

  // Logic to check if an item (section, column, field) is visible based on conditions
  const isVisible = (item: any) => {
    if (item.hidden) return false;
    if (!item.conditions || item.conditions.length === 0) return true;
    return checkConditions(item.conditions, submission);
  };

  // Handle page navigation
  const handleNext = async () => {
    const currentPageFieldIds: string[] = [];
    currentPage.sections.forEach(section => {
        if (isVisible(section)) {
            section.columns.forEach(column => {
                if (isVisible(column)) {
                    column.fields.forEach(field => {
                        if (isVisible(field)) {
                            currentPageFieldIds.push(field.id);
                        }
                    });
                }
            });
        }
    });

    const isPageValid = await trigger(currentPageFieldIds);

    if (isPageValid) {
      if (currentPageIndex < visiblePages.length - 1) {
        setCurrentPageIndex(prev => prev + 1);
        window.scrollTo(0, 0);
      }
    }
  };

  const handlePrev = () => {
    if (currentPageIndex > 0) {
      setCurrentPageIndex(prev => prev - 1);
      window.scrollTo(0, 0);
    }
  };

  const onFormSubmit = async (data: Record<string, any>) => {
    if (onSubmit) {
      setIsSubmitting(true);
      try {
        await onSubmit(data);
      } catch (error) {
        console.error('Submission failed', error);
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <DebugProvider>
      <FormProvider {...methods}>
        {!currentPage ? (
          <div className="text-center p-8 text-gray-500">No pages to display</div>
        ) : (
          <FormLayout 
            className={cn("w-full max-w-4xl mx-auto", schema.settings?.customCss)}
            debugProps={{
              values: submission,
              errors: errors,
              isSubmitting: isSubmitting || isFormSubmitting
            }}
          >
            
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
                    style={{ width: `\${((currentPageIndex + 1) / visiblePages.length) * 100}%` }}
                  ></div>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
              {currentPage.title && (
                <h2 className="text-2xl font-bold text-gray-900 mb-6">{currentPage.title}</h2>
              )}
              
              {currentPage.sections.map((section) => (
                isVisible(section) && (
                  <div key={section.id} className="space-y-6">
                     <FormSectionRenderer 
                        section={section}
                        schema={schema}
                        submission={submission}
                        readOnly={readOnly}
                        language={language}
                     />
                  </div>
                )
              ))}

              {/* Navigation / Submit Buttons */}
              {!readOnly && (
                <div className="mt-8 flex justify-between pt-6 border-t">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handlePrev}
                    disabled={currentPageIndex === 0}
                    className={currentPageIndex === 0 ? 'invisible' : ''}
                  >
                    Previous
                  </Button>

                  {currentPageIndex === visiblePages.length - 1 ? (
                     showSubmit && (
                        <Button type="submit" disabled={isSubmitting || isFormSubmitting} className="bg-green-600 hover:bg-green-700">
                        {isSubmitting || isFormSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />}
                        {submitLabel}
                        </Button>
                     )
                  ) : (
                    <Button type="button" onClick={handleNext}>
                      Next
                    </Button>
                  )}
                </div>
              )}
            </form>
            
          </FormLayout>
        )}
      </FormProvider>
    </DebugProvider>
  );
}
