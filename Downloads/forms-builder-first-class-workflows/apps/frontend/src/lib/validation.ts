import { z } from 'zod';
import { FormField, FieldValidation, ValidationRule } from '../types/form-builder';

export interface ValidationResult {
  isValid: boolean;
  errors: Record<string, string[]>;
}

export interface FieldValidationResult {
  isValid: boolean;
  errors: string[];
}

export class FormValidationService {
  /**
   * Validate a single field value against its validation rules
   */
  validateField(field: FormField, value: any): FieldValidationResult {
    const errors: string[] = [];

    // Check required validation
    if (field.required && (value === undefined || value === null || value === '')) {
      errors.push(`${field.label} is required`);
      return { isValid: false, errors };
    }

    // If field is not required and value is empty, skip further validation
    if (!field.required && (value === undefined || value === null || value === '')) {
      return { isValid: true, errors: [] };
    }

    // Apply field-specific validation rules
    const fieldErrors = this.validateFieldRules(field, value);
    errors.push(...fieldErrors);

    // Apply advanced validation rules
    if (field.validation?.rules) {
      const ruleErrors = this.validateRules(field.validation.rules, value, field);
      errors.push(...ruleErrors);
    }

    // Apply legacy validation properties for backward compatibility
    const legacyErrors = this.validateLegacyRules(field.validation, value);
    errors.push(...legacyErrors);

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate an entire form (all fields)
   */
  validateForm(fields: FormField[], formData: Record<string, any>): ValidationResult {
    const errors: Record<string, string[]> = {};
    let isValid = true;

    for (let fieldIndex = 0; fieldIndex < fields.length; fieldIndex++) {
      const field = fields[fieldIndex];
      const fieldValue = formData[field.name];
      const result = this.validateField(field, fieldValue);

      if (!result.isValid) {
        errors[field.name] = result.errors;
        isValid = false;
      }
    }

    return { isValid, errors };
  }

  /**
   * Generate a Zod schema for a form field
   */
  generateFieldSchema(field: FormField): z.ZodType<any> {
    let schema: z.ZodType<any>;

    // Base schema based on field type
    const type = field.type as string;
    const dataType = field.properties?.dataType;
    const inputType = field.properties?.inputType;

    switch (type) {
      case 'text':
        if (dataType === 'email' || inputType === 'email') {
          schema = z.string().email('Invalid email address');
        } else if (dataType === 'url' || inputType === 'url') {
          schema = z.string().url('Invalid URL');
        } else if (dataType === 'phone' || inputType === 'phone') {
          schema = z.string().regex(/^\+?[0-9\s-()]+$/, 'Invalid phone number');
        } else {
          schema = z.string();
        }
        break;
      case 'textarea':
        schema = z.string();
        break;
      case 'rich_text':
        schema = z.string();
        break;
      case 'select':
      case 'radio':
        schema = z.string();
        break;
      case 'multiselect':
      case 'checkbox':
        schema = z.array(z.string());
        break;
      case 'lookup':
      case 'datasource':
        const storeWholeObject = field.properties?.dataSource?.mapping?.storeWholeObject;
        const allowMultiple = field.properties?.dataSource?.allowMultiple;
        
        if (storeWholeObject) {
          schema = allowMultiple ? z.array(z.any()) : z.any();
        } else {
          schema = allowMultiple ? z.array(z.string()) : z.string();
        }
        break;
      case 'date':
        schema = z.date();
        break;
      case 'email':
        schema = z.string().email();
        break;
      case 'url':
        schema = z.string().url();
        break;
      case 'phone':
        schema = z.string().regex(/^\+?[0-9\s-()]+$/, 'Invalid phone number');
        break;
      case 'file':
        schema = z.any(); // File validation handled separately
        break;
      default:
        schema = z.any();
    }

    // Apply required validation
    if (!field.required) {
      schema = schema.optional();
    }

    // Apply advanced validation rules
    if (field.validation?.rules) {
      schema = this.applyValidationRules(schema, field.validation.rules);
    }

    // Apply legacy validation
    schema = this.applyLegacyValidation(schema, field.validation);

    return schema;
  }

  /**
   * Generate a complete Zod schema for an entire form
   */
  generateFormSchema(fields: FormField[]): z.ZodSchema<Record<string, any>> {
    const shape: Record<string, z.ZodType<any>> = {};

    for (let fieldIndex = 0; fieldIndex < fields.length; fieldIndex++) {
      const field = fields[fieldIndex];
      shape[field.name] = this.generateFieldSchema(field);
    }

    return z.object(shape);
  }

  /**
   * Validate field against advanced validation rules
   */
  private validateRules(rules: ValidationRule[], value: any, field: FormField): string[] {
    const errors: string[] = [];

    for (let ruleIndex = 0; ruleIndex < rules.length; ruleIndex++) {
      const rule = rules[ruleIndex];
      const error = this.validateSingleRule(rule, value, field);
      if (error) {
        errors.push(error);
      }
    }

    return errors;
  }

  /**
   * Validate a single advanced validation rule
   */
  private validateSingleRule(rule: ValidationRule, value: any, field: FormField): string | null {
    switch (rule.type) {
      case 'compare':
        return this.validateCompareRule(rule, value);
      case 'field_length':
        return this.validateLengthRule(rule, value);
      case 'regular_expression':
        return this.validateRegexRule(rule, value);
      case 'email':
        return this.isValidEmail(String(value || '')) ? null : (rule.message || rule.customMessage || 'Invalid email address');
      case 'url':
        return this.isValidUrl(String(value || '')) ? null : (rule.message || rule.customMessage || 'Invalid URL');
      case 'custom':
        return this.validateCustomRule(rule, value);
      default:
        return null;
    }
  }

  /**
   * Validate legacy validation properties for backward compatibility
   */
  private validateLegacyRules(validation?: FieldValidation, value?: any): string[] {
    const errors: string[] = [];

    if (!validation) return errors;

    // String length validation
    if (typeof value === 'string') {
      if (validation.minLength && value.length < validation.minLength) {
        errors.push(`Minimum length is ${validation.minLength} characters`);
      }
      if (validation.maxLength && value.length > validation.maxLength) {
        errors.push(`Maximum length is ${validation.maxLength} characters`);
      }
    }

    // Numeric validation
    if (typeof value === 'number') {
      if (validation.minValue !== undefined && value < validation.minValue) {
        errors.push(`Value must be at least ${validation.minValue}`);
      }
      if (validation.maxValue !== undefined && value > validation.maxValue) {
        errors.push(`Value must be at most ${validation.maxValue}`);
      }
    }

    // Custom regex validation
    if ((validation.customRegex || validation.pattern) && typeof value === 'string') {
      try {
        const regex = new RegExp(validation.customRegex || validation.pattern!);
        if (!regex.test(value)) {
          errors.push(validation.customMessage || 'Invalid format');
        }
      } catch (error) {
        errors.push('Invalid regex pattern');
      }
    }

    // File validation
    if (validation.fileTypes && value instanceof File) {
      const fileType = value.type;
      if (!validation.fileTypes.includes(fileType)) {
        errors.push(`File type not allowed. Allowed types: ${validation.fileTypes.join(', ')}`);
      }
    }

    if (validation.maxFileSize && value instanceof File) {
      if (value.size > validation.maxFileSize) {
        errors.push(`File size exceeds maximum of ${this.formatFileSize(validation.maxFileSize)}`);
      }
    }

    return errors;
  }

  /**
   * Validate field-specific rules based on field type
   */
  private validateFieldRules(field: FormField, value: any): string[] {
    const errors: string[] = [];

    // Check specific field types or text field with dataType/inputType
    const type = field.type;
    const dataType = field.properties?.dataType;
    const inputType = field.properties?.inputType;

    if ((type === 'email' || (type === 'text' && (dataType === 'email' || inputType === 'email'))) && value) {
      if (!this.isValidEmail(value)) {
        errors.push('Invalid email address');
      }
    }

    if ((type === 'phone' || (type === 'text' && (dataType === 'phone' || inputType === 'phone'))) && value) {
      if (!this.isValidPhone(value)) {
        errors.push('Invalid phone number');
      }
    }

    if ((type === 'url' || (type === 'text' && (dataType === 'url' || inputType === 'url'))) && value) {
      if (!this.isValidUrl(value)) {
        errors.push('Invalid URL');
      }
    }

    switch (field.type) {
      case 'date':
        if (value) {
          const date = new Date(value);
          if (isNaN(date.getTime())) {
            errors.push('Invalid date format');
          } else {
            const minDate = field.validation?.minDate || field.properties?.minDate;
            if (minDate && new Date(value) < new Date(minDate)) {
              errors.push(`Date must be on or after ${minDate}`);
            }
            const maxDate = field.validation?.maxDate || field.properties?.maxDate;
            if (maxDate && new Date(value) > new Date(maxDate)) {
              errors.push(`Date must be on or before ${maxDate}`);
            }
          }
        }
        break;

      case 'multiselect':
      case 'checkbox':
        if (Array.isArray(value)) {
          const maxSelection = field.validation?.maxSelection || field.properties?.maxSelection;
          if (maxSelection && value.length > maxSelection) {
            errors.push(`Maximum ${maxSelection} options allowed`);
          }
        }
        break;
    }

    return errors;
  }

  // Rule validation helpers
  private validateCompareRule(rule: ValidationRule, value: any): string | null {
    if (!rule.operator || rule.value === undefined) return null;

    const compareValue = rule.value;
    let isValid = false;

    switch (rule.operator) {
      case 'equals':
        isValid = value === compareValue;
        break;
      case 'not_equals':
        isValid = value !== compareValue;
        break;
      case 'greater_than':
        isValid = value > compareValue;
        break;
      case 'less_than':
        isValid = value < compareValue;
        break;
      case 'greater_equal':
        isValid = value >= compareValue;
        break;
      case 'less_equal':
        isValid = value <= compareValue;
        break;
      case 'contains':
        isValid = String(value).includes(String(compareValue));
        break;
      case 'starts_with':
        isValid = String(value).startsWith(String(compareValue));
        break;
      case 'ends_with':
        isValid = String(value).endsWith(String(compareValue));
        break;
      case 'matches_regex':
        if (rule.customRegex) {
          try {
            const regex = new RegExp(rule.customRegex);
            isValid = regex.test(String(value));
          } catch {
            return 'Invalid regex pattern';
          }
        }
        break;
    }

    return isValid ? null : (rule.customMessage || 'Validation failed');
  }

  private validateLengthRule(rule: ValidationRule, value: any): string | null {
    const str = String(value || '');
    const length = str.length;

    if (rule.operator === 'greater_than' && rule.value && length <= rule.value) {
      return rule.customMessage || `Must be longer than ${rule.value} characters`;
    }
    if (rule.operator === 'less_than' && rule.value && length >= rule.value) {
      return rule.customMessage || `Must be shorter than ${rule.value} characters`;
    }
    if (rule.operator === 'equals' && rule.value && length !== rule.value) {
      return rule.customMessage || `Must be exactly ${rule.value} characters`;
    }

    return null;
  }

  private validateRegexRule(rule: ValidationRule, value: any): string | null {
    if (!rule.customRegex) return null;

    try {
      const regex = new RegExp(rule.customRegex);
      if (!regex.test(String(value))) {
        return rule.customMessage || 'Does not match required pattern';
      }
    } catch {
      return 'Invalid regex pattern';
    }

    return null;
  }

  private validateCustomRule(rule: ValidationRule, value: any): string | null {
    // Custom validation logic can be implemented here
    // For now, always pass (extend as needed)
    return null;
  }

  // Zod schema helpers
  private applyValidationRules(schema: z.ZodType<any>, rules: ValidationRule[]): z.ZodType<any> {
    let result = schema;

    for (let ruleIndex = 0; ruleIndex < rules.length; ruleIndex++) {
      const rule = rules[ruleIndex];
      switch (rule.type) {
        case 'field_length':
          result = this.applyLengthRule(result, rule);
          break;
        case 'regular_expression':
          result = this.applyRegexRule(result, rule);
          break;
        case 'compare':
          result = this.applyCompareRule(result, rule);
          break;
        case 'email':
          result = (result as z.ZodString).email(rule.message || rule.customMessage || 'Invalid email address');
          break;
        case 'url':
          result = (result as z.ZodString).url(rule.message || rule.customMessage || 'Invalid URL');
          break;
      }
    }

    return result;
  }

  private applyLegacyValidation(schema: z.ZodType<any>, validation?: FieldValidation): z.ZodType<any> {
    if (!validation) return schema;

    let result = schema;

    // String length validation
    if (validation.minLength || validation.maxLength) {
      result = z.string().refine((val) => {
        if (validation.minLength && val.length < validation.minLength) return false;
        if (validation.maxLength && val.length > validation.maxLength) return false;
        return true;
      }, {
        message: validation.customMessage || this.generateLengthMessage(validation)
      });
    }

    // Numeric validation
    if (validation.minValue !== undefined || validation.maxValue !== undefined) {
      result = z.number().refine((val) => {
        if (validation.minValue !== undefined && val < validation.minValue) return false;
        if (validation.maxValue !== undefined && val > validation.maxValue) return false;
        return true;
      }, {
        message: validation.customMessage || this.generateRangeMessage(validation)
      });
    }

    return result;
  }

  private applyLengthRule(schema: z.ZodType<any>, rule: ValidationRule): z.ZodType<any> {
    return schema.refine((val) => {
      const str = String(val);
      if (rule.operator === 'greater_than' && rule.value) return str.length > rule.value;
      if (rule.operator === 'less_than' && rule.value) return str.length < rule.value;
      if (rule.operator === 'equals' && rule.value) return str.length === rule.value;
      return true;
    }, rule.customMessage || 'Length validation failed');
  }

  private applyRegexRule(schema: z.ZodType<any>, rule: ValidationRule): z.ZodType<any> {
    if (!rule.customRegex) return schema;

    return schema.refine((val) => {
      try {
        const regex = new RegExp(rule.customRegex!);
        return regex.test(String(val));
      } catch {
        return false;
      }
    }, rule.customMessage || 'Regex validation failed');
  }

  private applyCompareRule(schema: z.ZodType<any>, rule: ValidationRule): z.ZodType<any> {
    if (!rule.operator || rule.value === undefined) return schema;

    return schema.refine((val) => {
      const compareValue = rule.value;
      switch (rule.operator) {
        case 'equals': return val === compareValue;
        case 'not_equals': return val !== compareValue;
        case 'greater_than': return val > compareValue;
        case 'less_than': return val < compareValue;
        case 'greater_equal': return val >= compareValue;
        case 'less_equal': return val <= compareValue;
        case 'contains': return String(val).includes(String(compareValue));
        case 'starts_with': return String(val).startsWith(String(compareValue));
        case 'ends_with': return String(val).endsWith(String(compareValue));
        default: return true;
      }
    }, rule.customMessage || 'Comparison validation failed');
  }

  // Utility methods
  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  private isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  private isValidPhone(phone: string): boolean {
    const phoneRegex = /^\+?[\d\s\-\(\)]+$/;
    return phoneRegex.test(phone) && phone.replace(/\D/g, '').length >= 10;
  }

  private formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  private generateLengthMessage(validation: FieldValidation): string {
    const parts: string[] = [];
    if (validation.minLength) parts.push(`at least ${validation.minLength} characters`);
    if (validation.maxLength) parts.push(`at most ${validation.maxLength} characters`);
    return `Length must be ${parts.join(' and ')}`;
  }

  private generateRangeMessage(validation: FieldValidation): string {
    const parts: string[] = [];
    if (validation.minValue !== undefined) parts.push(`at least ${validation.minValue}`);
    if (validation.maxValue !== undefined) parts.push(`at most ${validation.maxValue}`);
    return `Value must be ${parts.join(' and ')}`;
  }
}

export const formValidationService = new FormValidationService();
