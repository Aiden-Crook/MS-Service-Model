import { AppError } from '../utils/AppError';
import { generateZodSchema } from '../utils/zod-schema-generator';

export class FormValidationService {
  validateFormSchema(schema: any): void {
    if (!schema || typeof schema !== 'object') {
      throw new AppError('Invalid form schema', 400);
    }

    // Basic validation - ensure required fields
    if (!schema.pages || !Array.isArray(schema.pages)) {
      throw new AppError('Form schema must contain pages array', 400);
    }

    if (schema.pages.length === 0) {
      throw new AppError('Form must contain at least one page', 400);
    }

    this.validateVariableUniqueness(schema);
    this.validateSettings(schema.settings);
  }

  validateSettings(settings: any): void {
    if (!settings) return; // Settings are optional

    if (typeof settings !== 'object') {
      throw new AppError('Settings must be an object', 400);
    }

    // Header validation
    if (settings.header) {
      if (typeof settings.header !== 'object') {
        throw new AppError('Header settings must be an object', 400);
      }
      if (settings.header.enabled !== undefined && typeof settings.header.enabled !== 'boolean') {
        throw new AppError('Header enabled must be a boolean', 400);
      }
      if (settings.header.content !== undefined && typeof settings.header.content !== 'string') {
        throw new AppError('Header content must be a string', 400);
      }
      if (settings.header.alignment && !['left', 'center', 'right'].includes(settings.header.alignment)) {
        throw new AppError('Header alignment must be left, center, or right', 400);
      }
    }

    // Footer validation
    if (settings.footer) {
      if (typeof settings.footer !== 'object') {
        throw new AppError('Footer settings must be an object', 400);
      }
      if (settings.footer.enabled !== undefined && typeof settings.footer.enabled !== 'boolean') {
        throw new AppError('Footer enabled must be a boolean', 400);
      }
      if (settings.footer.content !== undefined && typeof settings.footer.content !== 'string') {
        throw new AppError('Footer content must be a string', 400);
      }
      if (settings.footer.alignment && !['left', 'center', 'right'].includes(settings.footer.alignment)) {
        throw new AppError('Footer alignment must be left, center, or right', 400);
      }
    }
  }

  validateVariableUniqueness(schema: any): void {
    const names = new Set<string>();

    // Helper to check and add name
    const checkName = (name: string) => {
      if (!name) return;
      const normalized = name.toLowerCase().trim(); 
      
      if (names.has(normalized)) {
        throw new AppError(`Duplicate variable name found: "${name}"`, 400);
      }
      names.add(normalized);
    };

    // Traverse fields
    if (schema.pages && Array.isArray(schema.pages)) {
      schema.pages.forEach((page: any) => {
        if (page.sections && Array.isArray(page.sections)) {
          page.sections.forEach((section: any) => {
            if (section.columns && Array.isArray(section.columns)) {
              section.columns.forEach((column: any) => {
                if (column.fields && Array.isArray(column.fields)) {
                  column.fields.forEach((field: any) => {
                     checkName(field.name);
                  });
                }
              });
            }
          });
        }
      });
    }

    // Traverse global variables
    if (schema.variables && Array.isArray(schema.variables)) {
      schema.variables.forEach((v: any) => {
        checkName(v.name);
      });
    }
  }

  /**
   * Validates submission data against the form schema using Zod.
   * 
   * @param schema The form schema
   * @param data The submission data to validate
   * @throws AppError if validation fails
   */
  validateSubmissionData(schema: any, data: any): void {
    if (!data || typeof data !== 'object') {
      throw new AppError('Invalid submission data', 400);
    }

    try {
      const zodSchema = generateZodSchema(schema);
      zodSchema.parse(data);
    } catch (error: any) {
      if (error.errors) {
        // Zod validation error
        const details = error.errors.map((e: any) => `${e.path.join('.')}: ${e.message}`).join(', ');
        throw new AppError(`Validation failed: ${details}`, 400);
      }
      throw new AppError(`Submission validation failed: ${error.message}`, 400);
    }
  }
}

export const formValidationService = new FormValidationService();

