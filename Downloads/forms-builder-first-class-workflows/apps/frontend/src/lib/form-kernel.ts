'use client';

import { FormSchema, FormField, FormCondition, FormValidationResult, FormPage } from '@/types/form-builder';
import { FormValidationService, FieldValidationResult } from './validation';
import { checkConditions } from './condition-utils';
import { evaluateExpression, substituteVariables } from '@/utils/form-utils';
import { offlineService } from './offline-service';

export interface FormRenderContext {
  schema: FormSchema;
  submissionData: Record<string, any>;
  readOnly: boolean;
  language?: string;
}

export interface FieldRenderState {
  field: FormField;
  value: any;
  isVisible: boolean;
  isValid: boolean;
  errors: string[];
  isRequired: boolean;
  isDisabled: boolean;
  calculatedValue?: any;
}

export interface FormKernelConfig {
  enableLivePreview?: boolean;
  enableValidation?: boolean;
  enableAutoFill?: boolean;
  debugMode?: boolean;
}

class FormKernel {
  private static instance: FormKernel;
  private validationService: FormValidationService;
  private config: FormKernelConfig;
  private schemaCache: Map<string, FormSchema> = new Map();
  private renderCallbacks: Set<(context: FormRenderContext) => void> = new Set();

  private constructor(config: FormKernelConfig = {}) {
    this.validationService = new FormValidationService();
    this.config = {
      enableLivePreview: true,
      enableValidation: true,
      enableAutoFill: true,
      debugMode: false,
      ...config
    };
  }

  static getInstance(config?: FormKernelConfig): FormKernel {
    if (!FormKernel.instance) {
      FormKernel.instance = new FormKernel(config);
    }
    return FormKernel.instance;
  }

  setConfig(config: Partial<FormKernelConfig>): void {
    this.config = { ...this.config, ...config };
  }

  getConfig(): FormKernelConfig {
    return { ...this.config };
  }

  cacheSchema(schema: FormSchema): void {
    this.schemaCache.set(schema.id, schema);
    // Also cache for offline use
    offlineService.cacheSchema(schema.id, schema);
    this.notifyRenderCallbacks();
  }

  getCachedSchema(formId: string): FormSchema | null {
    // Check memory cache first
    const memoryCached = this.schemaCache.get(formId);
    if (memoryCached) return memoryCached;

    // Fallback to offline persistent cache
    const offlineCached = offlineService.getCachedSchema(formId);
    if (offlineCached) {
      // Re-hydrate memory cache
      this.schemaCache.set(formId, offlineCached);
      return offlineCached;
    }

    return null;
  }

  clearCache(formId?: string): void {
    if (formId) {
      this.schemaCache.delete(formId);
    } else {
      this.schemaCache.clear();
    }
  }

  onRenderChange(callback: (context: FormRenderContext) => void): () => void {
    this.renderCallbacks.add(callback);
    return () => this.renderCallbacks.delete(callback);
  }

  private notifyRenderCallbacks(): void {
    if (this.config.debugMode) {
      // console.log('[FormKernel] Schema cache updated, notifying callbacks');
    }
    
    // Notify all registered callbacks
    this.renderCallbacks.forEach(callback => {
      // We don't have a single "current" context here, so we notify with 
      // the base schema if available, or empty if not.
      // Callbacks usually fetch what they need from the kernel anyway.
      callback({
        schema: Array.from(this.schemaCache.values())[0] || {} as FormSchema,
        submissionData: {},
        readOnly: false
      });
    });
  }

  validateField(field: FormField, value: any): FieldValidationResult {
    if (!this.config.enableValidation) {
      return { isValid: true, errors: [] };
    }
    return this.validationService.validateField(field, value);
  }

  validateForm(schema: FormSchema, submissionData: Record<string, any>): FormValidationResult {
    if (!this.config.enableValidation) {
      return { isValid: true, errors: {} };
    }

    const allFields: FormField[] = [];
    schema.pages.forEach(page => {
      page.sections.forEach(section => {
        section.columns.forEach(column => {
          allFields.push(...column.fields);
        });
      });
    });

    return this.validationService.validateForm(allFields, submissionData);
  }

  isFieldVisible(field: FormField, submissionData: Record<string, any>): boolean {
    if (!field.conditions || field.conditions.length === 0) return true;
    return checkConditions(field.conditions, submissionData);
  }

  getFieldRenderState(field: FormField, submissionData: Record<string, any>, readOnly: boolean): FieldRenderState {
    const value = submissionData[field.id];
    const isVisible = this.isFieldVisible(field, submissionData);
    const validationResult = isVisible ? this.validateField(field, value) : { isValid: true, errors: [] };
    const isDisabled = readOnly || field.properties?.disabled || false;

    let calculatedValue: any;
    if (field.logic?.calculatedValue && this.config.enableAutoFill) {
      try {
        calculatedValue = evaluateExpression(field.logic.calculatedValue, submissionData);
      } catch (e) {
        if (this.config.debugMode) {
          console.warn('[FormKernel] Failed to calculate value:', e);
        }
      }
    }

    return {
      field,
      value,
      isVisible,
      isValid: validationResult.isValid,
      errors: validationResult.errors,
      isRequired: field.required,
      isDisabled,
      calculatedValue
    };
  }

  calculateAutoFillUpdates(schema: FormSchema, submissionData: Record<string, any>): Record<string, any> {
    if (!this.config.enableAutoFill) return {};

    const updates: Record<string, any> = {};

    schema.pages.forEach(page => {
      page.sections.forEach(section => {
        section.columns.forEach(column => {
          column.fields.forEach(field => {
            if (!this.isFieldVisible(field, submissionData)) return;

            if (field.logic?.calculatedValue) {
              try {
                const calculated = evaluateExpression(field.logic.calculatedValue, submissionData);
                if (calculated !== null && calculated !== undefined) {
                  if (submissionData[field.id] !== calculated) {
                    updates[field.id] = calculated;
                  }
                }
              } catch (e) {
                if (this.config.debugMode) {
                  console.warn('[FormKernel] Auto-fill calculation failed:', e);
                }
              }
            }

            const defaultValue = field.defaultValue || field.logic?.defaultValue;
            if (defaultValue && typeof defaultValue === 'string' && defaultValue.includes('{{')) {
              try {
                const substituted = substituteVariables(defaultValue, submissionData);
                const currentValue = submissionData[field.id];

                if (
                  currentValue === undefined ||
                  currentValue === '' ||
                  currentValue === defaultValue
                ) {
                  if (currentValue !== substituted) {
                    updates[field.id] = substituted;
                  }
                }
              } catch (e) {
                if (this.config.debugMode) {
                  console.warn('[FormKernel] Variable substitution failed:', e);
                }
              }
            }
          });
        });
      });
    });

    return updates;
  }

  getVisibleFields(schema: FormSchema, submissionData: Record<string, any>): FormField[] {
    const visibleFields: FormField[] = [];

    schema.pages.forEach(page => {
      if (page.conditions && !checkConditions(page.conditions, submissionData)) return;

      page.sections.forEach(section => {
        if (section.conditions && !checkConditions(section.conditions, submissionData)) return;

        section.columns.forEach(column => {
          column.fields.forEach(field => {
            if (this.isFieldVisible(field, submissionData)) {
              visibleFields.push(field);
            }
          });
        });
      });
    });

    return visibleFields;
  }

  getVisiblePages(schema: FormSchema, submissionData: Record<string, any>): FormPage[] {
    if (!schema.pages) return [];
    return schema.pages.filter(page => {
      if (page.hidden) return false;
      if (page.conditions && page.conditions.length > 0) {
        return checkConditions(page.conditions, submissionData);
      }
      return true;
    });
  }

  getRenderContext(schema: FormSchema, submissionData: Record<string, any>, readOnly = false, language?: string): FormRenderContext {
    return {
      schema,
      submissionData: { ...submissionData },
      readOnly,
      language
    };
  }

  exportSchema(schema: FormSchema): string {
    return JSON.stringify(schema, null, 2);
  }

  importSchema(schemaJson: string): FormSchema {
    try {
      const schema = JSON.parse(schemaJson) as FormSchema;
      this.cacheSchema(schema);
      return schema;
    } catch (e) {
      throw new Error('Invalid schema format');
    }
  }

  cloneSchema(schema: FormSchema): FormSchema {
    const cloned = JSON.parse(JSON.stringify(schema)) as FormSchema;
    cloned.id = `${schema.id}_clone_${Date.now()}`;
    cloned.name = `${schema.name} (Copy)`;
    this.cacheSchema(cloned);
    return cloned;
  }
}

export default FormKernel;
