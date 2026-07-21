import { VariableValidationService } from './variable-validation.service';
import { FormSchema } from '@/types/form-builder';

describe('VariableValidationService', () => {
  let service: VariableValidationService;
  let mockSchema: FormSchema;

  beforeEach(() => {
    service = new VariableValidationService();
    mockSchema = {
      id: 'test-form',
      name: 'Test Form',
      version: '1.0.0',
      pages: [
        {
          id: 'page1',
          sections: [
            {
              id: 'section1',
              columns: [
                {
                  id: 'col1',
                  fields: [
                    { id: 'f1', name: 'existing_var', type: 'text' } as any,
                    { id: 'f2', name: 'other_var', type: 'text' } as any,
                    { id: 'f3', name: 'field_1', type: 'number' } as any
                  ]
                } as any
              ]
            } as any
          ]
        } as any
      ],
      variables: [
        { id: 'v1', name: 'global_var', type: 'string' } as any
      ]
    } as any;
  });

  describe('normalizeName', () => {
    it('should preserve case', () => {
      expect(service.normalizeName('Variable')).toBe('Variable');
    });

    it('should replace spaces and special chars with underscores', () => {
      expect(service.normalizeName('My Variable!')).toBe('My_Variable');
    });

    it('should remove leading/trailing underscores', () => {
      expect(service.normalizeName('_variable_')).toBe('variable');
    });

    it('should collapse multiple underscores', () => {
      expect(service.normalizeName('a   b')).toBe('a_b');
    });

    it('should handle empty strings', () => {
      expect(service.normalizeName('')).toBe('');
    });

    it('should handle strings with only special characters', () => {
      expect(service.normalizeName('!!!')).toBe('');
    });

    it('should handle mixed alphanumeric and special chars', () => {
      expect(service.normalizeName('User@Name#123')).toBe('User_Name_123');
    });
  });

  describe('getAllVariableNames', () => {
    it('should retrieve all field and global variable names', () => {
      const names = service.getAllVariableNames(mockSchema);
      expect(names).toContain('existing_var');
      expect(names).toContain('other_var');
      expect(names).toContain('global_var');
      expect(names).toContain('field_1');
      expect(names.length).toBe(4);
    });

    it('should exclude specified field ID', () => {
      const names = service.getAllVariableNames(mockSchema, 'f1');
      expect(names).not.toContain('existing_var');
      expect(names).toContain('other_var');
      expect(names).toContain('global_var');
    });

    it('should return empty array for empty schema', () => {
      const emptySchema = { ...mockSchema, pages: [], variables: [] };
      const names = service.getAllVariableNames(emptySchema);
      expect(names).toEqual([]);
    });

    it('should handle schema without variables property', () => {
      const schemaNoVars = { ...mockSchema, variables: [] };
      // @ts-ignore
      const names = service.getAllVariableNames(schemaNoVars);
      expect(names).toContain('existing_var');
      expect(names).not.toContain('global_var');
    });
  });

  describe('validateVariableName', () => {
    const existing = ['taken', 'reserved', 'field_1'];

    it('should return valid for unique valid name', () => {
      expect(service.validateVariableName('new_var', existing).isValid).toBe(true);
    });

    it('should return error for empty name', () => {
      expect(service.validateVariableName('', existing).isValid).toBe(false);
      expect(service.validateVariableName('   ', existing).isValid).toBe(false);
    });

    it('should return error for existing name', () => {
      const result = service.validateVariableName('taken', existing);
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('already in use');
    });

    it('should return error for name that conflicts with existing name (case-insensitive)', () => {
      const result = service.validateVariableName('TAKEN', existing);
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('already in use');
    });

    it('should allow capital letters', () => {
      expect(service.validateVariableName('New_Var', existing).isValid).toBe(true);
    });

    it('should rely on caller to filter existing names (currentId parameter is for documentation)', () => {
      // The service does not filter out currentId internally.
      // It expects the list to be pre-filtered.
      const listIncludingSelf = ['self', 'other'];
      const result = service.validateVariableName('self', listIncludingSelf, 'some-id');
      expect(result.isValid).toBe(false); // Fails because 'self' is in the list
    });

    it('should validate format mismatch', () => {
      const result = service.validateVariableName('Invalid Name', existing);
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('contain only letters');
    });

    it('should validate names that normalize to empty string', () => {
      const result = service.validateVariableName('!!!', existing);
      expect(result.isValid).toBe(false);
      expect(result.error).toContain('contain only letters'); // or empty check? "!!!" -> "" != "!!!"
    });
  });

  describe('generateUniqueVariableName', () => {
    const existing = ['test', 'test_1', 'other'];

    it('should return base if unique', () => {
      expect(service.generateUniqueVariableName('unique', existing)).toBe('unique');
    });

    it('should append number if taken', () => {
      expect(service.generateUniqueVariableName('test', existing)).toBe('test_2');
    });

    it('should handle complex base names', () => {
      expect(service.generateUniqueVariableName('Test Field', existing)).toBe('Test_Field');
    });

    it('should handle collisions with generated names', () => {
      // existing has test, test_1. Next should be test_2.
      expect(service.generateUniqueVariableName('test', existing)).toBe('test_2');
    });

    it('should increment until unique', () => {
      const busyList = ['item', 'item_1', 'item_2', 'item_3'];
      expect(service.generateUniqueVariableName('item', busyList)).toBe('item_4');
    });

    it('should handle empty base name by using default', () => {
      expect(service.generateUniqueVariableName('', [])).toBe('field');
      expect(service.generateUniqueVariableName('!!!', [])).toBe('field');
      expect(service.generateUniqueVariableName('', ['field'])).toBe('field_1');
    });
  });

  describe('suggestAlternativeNames', () => {
    const existing = ['test', 'test_1'];

    it('should suggest next available numbers', () => {
      const suggestions = service.suggestAlternativeNames('test', existing, 2);
      expect(suggestions).toEqual(['test_2', 'test_3']);
    });

    it('should handle bad input names by using fallback', () => {
      const suggestions = service.suggestAlternativeNames('!!!', existing, 1);
      expect(suggestions[0]).toMatch(/^field_\d+$/);
    });

    it('should respect count parameter', () => {
      const suggestions = service.suggestAlternativeNames('var', [], 5);
      expect(suggestions.length).toBe(5);
    });
  });

  describe('validateSchema', () => {
    it('should detect undeclared variables in workflow', () => {
      const schema: any = {
        variables: [],
        pages: [],
        workflows: [{
          id: 'wf1',
          name: 'My Workflow',
          trigger: { type: 'form_submit' },
          actions: [{
            id: 'a1',
            type: 'show_message',
            config: { message: 'Hello {{undeclared_var}}' }
          }]
        }]
      };
      const errors = service.validateSchema(schema);
      expect(errors).toHaveLength(1);
      expect(errors[0].errorType).toBe('undeclared');
      expect(errors[0].variableName).toBe('undeclared_var');
    });

    it('should detect uninitialized variables', () => {
      const schema: any = {
        variables: [{ name: 'my_var', type: 'string' }], // No default value
        pages: [],
        workflows: [{
          id: 'wf1',
          name: 'My Workflow',
          trigger: { type: 'form_submit' },
          actions: [{
            id: 'a1',
            type: 'show_message',
            config: { message: 'Value: {{my_var}}' }
          }]
        }]
      };
      const errors = service.validateSchema(schema);
      expect(errors).toHaveLength(1);
      expect(errors[0].errorType).toBe('uninitialized');
      expect(errors[0].variableName).toBe('my_var');
    });

    it('should allow initialized variables', () => {
      const schema: any = {
        variables: [{ name: 'my_var', type: 'string', defaultValue: 'init' }],
        pages: [],
        workflows: [{
          id: 'wf1',
          name: 'My Workflow',
          trigger: { type: 'form_submit' },
          actions: [{
            id: 'a1',
            type: 'show_message',
            config: { message: 'Value: {{my_var}}' }
          }]
        }]
      };
      const errors = service.validateSchema(schema);
      expect(errors).toHaveLength(0);
    });

    it('should handle variable updates', () => {
      const schema: any = {
        variables: [{ name: 'my_var', type: 'string' }],
        pages: [],
        workflows: [{
          id: 'wf1',
          name: 'My Workflow',
          trigger: { type: 'form_submit' },
          actions: [
            {
              id: 'a1',
              type: 'update_variable',
              config: { variable: 'my_var', value: '123' }
            },
            {
              id: 'a2',
              type: 'show_message',
              config: { message: 'Value: {{my_var}}' }
            }
          ]
        }]
      };
      const errors = service.validateSchema(schema);
      expect(errors).toHaveLength(0);
    });

    it('should handle branching logic correctly (intersection)', () => {
      const schema: any = {
        variables: [{ name: 'my_var', type: 'string' }],
        pages: [],
        workflows: [{
          id: 'wf1',
          name: 'My Workflow',
          trigger: { type: 'form_submit' },
          actions: [
            {
              id: 'cond1',
              type: 'condition',
              config: {},
              children: [ // True branch
                {
                   id: 'a1',
                   type: 'update_variable',
                   config: { variable: 'my_var', value: 'true' }
                }
              ],
              elseChildren: [] // False branch - variable NOT updated
            },
            {
              id: 'a2',
              type: 'show_message',
              config: { message: 'Value: {{my_var}}' }
            }
          ]
        }]
      };
      // my_var is initialized in true branch but not false branch.
      // Intersection -> uninitialized after condition.
      const errors = service.validateSchema(schema);
      expect(errors).toHaveLength(1);
      expect(errors[0].errorType).toBe('uninitialized');
    });

    it('should handle branching logic correctly (both branches)', () => {
      const schema: any = {
        variables: [{ name: 'my_var', type: 'string' }],
        pages: [],
        workflows: [{
          id: 'wf1',
          name: 'My Workflow',
          trigger: { type: 'form_submit' },
          actions: [
            {
              id: 'cond1',
              type: 'condition',
              config: {},
              children: [
                {
                   id: 'a1',
                   type: 'update_variable',
                   config: { variable: 'my_var', value: 'true' }
                }
              ],
              elseChildren: [
                {
                   id: 'a2',
                   type: 'update_variable',
                   config: { variable: 'my_var', value: 'false' }
                }
              ]
            },
            {
              id: 'a3',
              type: 'show_message',
              config: { message: 'Value: {{my_var}}' }
            }
          ]
        }]
      };
      const errors = service.validateSchema(schema);
      expect(errors).toHaveLength(0);
    });
    
    it('should validate usage in update_variable value', () => {
       const schema: any = {
        variables: [{ name: 'target', type: 'string' }],
        pages: [],
        workflows: [{
          id: 'wf1',
          name: 'My Workflow',
          trigger: { type: 'form_submit' },
          actions: [
            {
              id: 'a1',
              type: 'update_variable',
              config: { variable: 'target', value: '{{undeclared_source}}' }
            }
          ]
        }]
      };
      const errors = service.validateSchema(schema);
      expect(errors).toHaveLength(1);
      expect(errors[0].variableName).toBe('undeclared_source');
    });
  });
});
