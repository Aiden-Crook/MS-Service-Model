'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { FormSchema } from '@/types/form-builder';
import FormKernel, { FormRenderContext, FormKernelConfig, FieldRenderState } from './form-kernel';

interface FormKernelProviderProps {
  children: ReactNode;
  config?: FormKernelConfig;
}

interface FormKernelContextValue {
  kernel: FormKernel;
  schema: FormSchema | null;
  submissionData: Record<string, any>;
  readOnly: boolean;
  language: string | undefined;
  setSchema: (schema: FormSchema | null) => void;
  setSubmissionData: (data: Record<string, any> | ((prev: Record<string, any>) => Record<string, any>)) => void;
  setReadOnly: (readOnly: boolean) => void;
  setLanguage: (language: string | undefined) => void;
  updateField: (fieldId: string, value: any) => void;
  getFieldState: (fieldId: string) => FieldRenderState | null;
  validateField: (fieldId: string) => { isValid: boolean; errors: string[] };
  validateForm: () => { isValid: boolean; errors: Record<string, string[]> };
  calculateAutoFill: () => void;
  getRenderContext: () => FormRenderContext | null;
  getVisiblePages: () => any[];
  resetForm: () => void;
}

const FormKernelContext = createContext<FormKernelContextValue | null>(null);

export function FormKernelProvider({ children, config }: FormKernelProviderProps) {
  const kernel = FormKernel.getInstance(config);
  const [schema, setSchemaState] = useState<FormSchema | null>(null);
  
  // console.log('[FormKernelProvider] Current schema state:', schema?.id);
  const [submissionData, setSubmissionDataState] = useState<Record<string, any>>({});
  const [readOnly, setReadOnly] = useState(false);
  const [language, setLanguage] = useState<string | undefined>(undefined);
  const [autoFillPending, setAutoFillPending] = useState(false);

  useEffect(() => {
    const unsubscribe = kernel.onRenderChange(() => {
      if (schema) {
        const updatedSchema = kernel.getCachedSchema(schema.id);
        if (updatedSchema) {
          setSchemaState(updatedSchema);
        }
      }
    });

    return unsubscribe;
  }, [kernel, schema]);

  const setSchema = useCallback((newSchema: FormSchema | null) => {
    if (newSchema) {
      kernel.cacheSchema(newSchema);
      setSchemaState(newSchema);
      setSubmissionDataState({});
      setAutoFillPending(true);
    } else {
      setSchemaState(null);
      setSubmissionDataState({});
    }
  }, [kernel]);

  const setSubmissionData = useCallback((data: Record<string, any> | ((prev: Record<string, any>) => Record<string, any>)) => {
    setSubmissionDataState(prev => {
      const newData = typeof data === 'function' ? data(prev) : data;
      const merged = { ...prev, ...newData };
      setAutoFillPending(true);
      return merged;
    });
  }, []);

  const updateField = useCallback((fieldId: string, value: any) => {
    setSubmissionData(prev => {
      const updated = { ...prev, [fieldId]: value };
      setAutoFillPending(true);
      return updated;
    });
  }, []);

  const calculateAutoFill = useCallback(() => {
    if (!schema || !autoFillPending) return;

    const updates = kernel.calculateAutoFillUpdates(schema, submissionData);
    if (Object.keys(updates).length > 0) {
      setSubmissionDataState(prev => ({ ...prev, ...updates }));
    }
    setAutoFillPending(false);
  }, [kernel, schema, submissionData, autoFillPending]);

  useEffect(() => {
    calculateAutoFill();
  }, [calculateAutoFill]);

  const getFieldState = useCallback((fieldId: string): FieldRenderState | null => {
    if (!schema) return null;

    for (const page of schema.pages) {
      for (const section of page.sections) {
        for (const column of section.columns) {
          const field = column.fields.find(f => f.id === fieldId);
          if (field) {
            return kernel.getFieldRenderState(field, submissionData, readOnly);
          }
        }
      }
    }

    return null;
  }, [kernel, schema, submissionData, readOnly]);

  const validateField = useCallback((fieldId: string) => {
    if (!schema) return { isValid: true, errors: [] };

    for (const page of schema.pages) {
      for (const section of page.sections) {
        for (const column of section.columns) {
          const field = column.fields.find(f => f.id === fieldId);
          if (field) {
            const result = kernel.validateField(field, submissionData[fieldId]);
            return result;
          }
        }
      }
    }

    return { isValid: true, errors: [] };
  }, [kernel, schema, submissionData]);

  const validateForm = useCallback(() => {
    if (!schema) return { isValid: true, errors: {} };
    return kernel.validateForm(schema, submissionData);
  }, [kernel, schema, submissionData]);

  const getRenderContext = useCallback((): FormRenderContext | null => {
    if (!schema) return null;
    return kernel.getRenderContext(schema, submissionData, readOnly, language);
  }, [kernel, schema, submissionData, readOnly, language]);

  const getVisiblePages = useCallback(() => {
    if (!schema) return [];
    return kernel.getVisiblePages(schema, submissionData);
  }, [kernel, schema, submissionData]);

  const resetForm = useCallback(() => {
    setSubmissionDataState({});
    setAutoFillPending(false);
  }, []);

  const value: FormKernelContextValue = {
    kernel,
    schema,
    submissionData,
    readOnly,
    language,
    setSchema,
    setSubmissionData,
    setReadOnly,
    setLanguage,
    updateField,
    getFieldState,
    validateField,
    validateForm,
    calculateAutoFill,
    getRenderContext,
    getVisiblePages,
    resetForm
  };

  return (
    <FormKernelContext.Provider value={value}>
      {children}
    </FormKernelContext.Provider>
  );
}

export function useFormKernel(): FormKernelContextValue {
  const context = useContext(FormKernelContext);
  if (!context) {
    throw new Error('useFormKernel must be used within a FormKernelProvider');
  }
  return context;
}

export function useFormKernelSafe(): FormKernelContextValue | null {
  return useContext(FormKernelContext);
}
