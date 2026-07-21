import { FormSchema, FormWorkflow, WorkflowAction, FormVariable, FormField } from '@/types/form-builder';

export interface VariableUsageError {
  variableName: string;
  errorType: 'undeclared' | 'uninitialized';
  location: string;
  severity: 'error' | 'warning';
}

export class VariableValidationService {
  validateSchema(schema: FormSchema): VariableUsageError[] {
    if (!schema || !schema.workflows) return [];

    const errors: VariableUsageError[] = [];
    const declaredVars = new Set<string>();
    const initializedVars = new Set<string>();

    // 1. Collect Global Variables (Form Fields + Explicit Variables)
    if (schema.pages) {
      schema.pages.forEach(page => {
        page.sections.forEach(section => {
          section.columns.forEach(col => {
            col.fields.forEach(field => {
              declaredVars.add(field.name);
              initializedVars.add(field.name); // Form fields are always initialized (empty or default)
            });
          });
        });
      });
    }

    if (schema.variables) {
      schema.variables.forEach(v => {
        declaredVars.add(v.name);
        // Only consider initialized if it has a default value
        // We cast to any because defaultValue might not be strictly typed in all interfaces yet, 
        // but it's used in tests.
        const vAny = v as any;
        if (vAny.defaultValue !== undefined && vAny.defaultValue !== null && vAny.defaultValue !== '') {
           initializedVars.add(v.name);
        }
      });
    }

    // 2. Validate Each Workflow
    schema.workflows.forEach(workflow => {
      const workflowErrors = this.validateWorkflow(workflow, this.cloneSet(declaredVars), this.cloneSet(initializedVars));
      errors.push(...workflowErrors);
    });

    return errors;
  }

  private cloneSet(source: Set<string>): Set<string> {
    const copy = new Set<string>();
    source.forEach(v => copy.add(v));
    return copy;
  }

  private validateWorkflow(workflow: FormWorkflow, declaredVars: Set<string>, initiallyInitialized: Set<string>): VariableUsageError[] {
    const { errors } = this.processActionTree(workflow.actions, declaredVars, initiallyInitialized, workflow.name);
    return errors;
  }

  private processActionTree(
    actions: WorkflowAction[],
    declaredVars: Set<string>,
    initialized: Set<string>,
    workflowName: string
  ): { errors: VariableUsageError[], initialized: Set<string> } {
    const errors: VariableUsageError[] = [];
    const currentInitialized = this.cloneSet(initialized);

    for (let actionIndex = 0; actionIndex < actions.length; actionIndex++) {
      const action = actions[actionIndex];
      // 1. Check for usage in this action
      const { reads, writes } = this.extractVariablesFromAction(action);

      reads.forEach(varName => {
        if (!declaredVars.has(varName)) {
          errors.push({
            variableName: varName,
            errorType: 'undeclared',
            location: `Workflow: ${workflowName} > Action: ${action.type}`,
            severity: 'error'
          });
        } else if (!currentInitialized.has(varName)) {
           // Optional: Warn about uninitialized usage if not strictly enforced?
           // For now, we flag it.
           errors.push({
            variableName: varName,
            errorType: 'uninitialized',
            location: `Workflow: ${workflowName} > Action: ${action.type}`,
            severity: 'warning'
          });
        }
      });

      // 2. Update initialized set based on writes
      writes.forEach(varName => {
        currentInitialized.add(varName);
        declaredVars.add(varName); // Implicit declaration by assignment (if we allow that, or strict?)
        // Ideally, we only add to initialized if it was already declared.
        // But for this builder, we might allow implicit var creation or assume it's a local var.
        // Let's assume writes imply initialization.
      });

      // 3. Handle Branching (Conditions)
      if (action.type === 'condition') {
        const trueBranch = action.children || [];
        const falseBranch = action.elseChildren || [];

        // Process branches independently
        const trueResult = this.processActionTree(trueBranch, this.cloneSet(declaredVars), this.cloneSet(currentInitialized), workflowName);
        const falseResult = this.processActionTree(falseBranch, this.cloneSet(declaredVars), this.cloneSet(currentInitialized), workflowName);

        errors.push(...trueResult.errors);
        errors.push(...falseResult.errors);

        // Intersection of initialized variables from both branches
        // Only variables initialized in BOTH branches are considered initialized after the condition
        const trueInit = trueResult.initialized;
        const falseInit = falseResult.initialized;
        
        // Variables that were already initialized before the branch are kept
        // New variables must be in both to be kept
        const allNew = new Set<string>();
        trueInit.forEach(v => allNew.add(v));
        falseInit.forEach(v => allNew.add(v));
        
        allNew.forEach(v => {
            if (currentInitialized.has(v)) return; // Already init
            if (trueInit.has(v) && falseInit.has(v)) {
                currentInitialized.add(v);
            }
        });
      }
      
      // 4. Handle Loops
      else if (action.type === 'loop' && action.children) {
          const loopBody = action.children || [];
          // Loop body might not execute, so we don't assume its initializations persist 
          // (unless it's a do-while, but here it's standard loop)
          // We still validate inside the loop
          const loopResult = this.processActionTree(loopBody, this.cloneSet(declaredVars), this.cloneSet(currentInitialized), workflowName);
          errors.push(...loopResult.errors);
          
          // We do NOT add loopResult.initialized to currentInitialized because loop might run 0 times
      }
    }

    return { errors, initialized: currentInitialized };
  }

  private extractVariablesFromAction(action: WorkflowAction): { reads: Set<string>, writes: Set<string> } {
    const reads = new Set<string>();
    const writes = new Set<string>();

    if (!action.config) return { reads, writes };

    // 1. Extract from Config Strings ({{variable}})
    const strConfig = JSON.stringify(action.config);
    // Use exec loop instead of matchAll for ES5 compatibility
    const regex = /{{([^}]+)}}/g;
    let match;
    while ((match = regex.exec(strConfig)) !== null) {
      let varName = match[1].trim();
      if (varName.startsWith('variables.')) {
        varName = varName.replace('variables.', '');
      }
      reads.add(varName);
    }

    // 2. Special handling for 'update_variable'
    if (action.type === 'update_variable' && action.config.variable) {
      writes.add(action.config.variable);
    }
    
    // 3. Special handling for inputs that define variables (e.g. loop iterator)
    if (action.type === 'loop' && action.config.variableName) {
        writes.add(action.config.variableName);
        // Loop iterator is initialized FOR the loop body, but we handle that in recursion
        // Here we just mark it as a write so it's known? 
        // Actually, for 'loop', the variable is available INSIDE the loop.
        // The processActionTree logic for loop passes 'currentInitialized'. 
        // We should probably add it to the set passed to the loop body.
        // But for simplicity, we treat it as a write in the current scope (often loop vars leak in some languages, 
        // but in strict block scope they don't. Let's assume function scope for simplicity or let it leak).
        writes.add(action.config.variableName);
    }

    return { reads, writes };
  }

  getAllVariableNames(schema: FormSchema, excludeFieldId?: string): string[] {
    if (!schema) return [];

    const variables = new Set<string>();

    // 1. Form Fields
    if (schema.pages) {
      schema.pages.forEach(page => {
        page.sections.forEach(section => {
          section.columns.forEach(col => {
            col.fields.forEach(field => {
               if (field.id !== excludeFieldId && field.name) {
                 variables.add(field.name);
               }
            });
          });
        });
      });
    }

    // 2. Explicit Variables
    if (schema.variables) {
      schema.variables.forEach(v => {
        if (v.name) variables.add(v.name);
      });
    }

    const result: string[] = [];
    variables.forEach(v => result.push(v));
    return result;
  }

  normalizeName(name: string): string {
    if (!name) return '';
    
    // 0. Keep case but sanitize
    let normalized = name;

    // 1. Replace non-alphanumeric characters (including spaces) with underscores
    normalized = normalized.replace(/[^a-zA-Z0-9]/g, '_');
    
    // 2. Collapse multiple underscores
    normalized = normalized.replace(/_+/g, '_');
    
    // 3. Remove leading/trailing underscores
    normalized = normalized.replace(/^_+|_+$/g, '');
    
    // 4. Ensure it doesn't start with a number (if so, prepend 'field_')
    if (/^[0-9]/.test(normalized)) {
      normalized = 'field_' + normalized;
    }

    return normalized;
  }

  validateVariableName(name: string, existingNames: string[], excludeId?: string): { isValid: boolean; error?: string } {
    if (!name) return { isValid: false, error: 'Variable name is required' };
    
    // Basic regex for variable names (alphanumeric + underscore, start with letter/underscore)
    const validNameRegex = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
    if (!validNameRegex.test(name)) {
      return { isValid: false, error: 'Variable name must contain only letters, numbers, and underscores (no spaces)' };
    }

    if (existingNames.some(n => n && n.toLowerCase() === name.toLowerCase())) {
      return { isValid: false, error: `Variable name "${name}" is already in use` };
    }

    return { isValid: true };
  }

  // Helper to generate unique names
  generateUniqueVariableName(baseName: string, existingNames: string[]): string {
    // Ensure base name is normalized (no spaces, special chars)
    let candidate = this.normalizeName(baseName);
    
    // If normalization resulted in empty string (e.g. all special chars), use default
    if (!candidate) candidate = 'field';

    let counter = 1;
    const lowerExisting = existingNames
      .filter(n => typeof n === 'string')
      .map(n => n.toLowerCase());
    
    // Check original candidate first
    if (!lowerExisting.includes(candidate.toLowerCase())) {
      return candidate;
    }
    
    // Try with suffixes
    while (lowerExisting.includes(`${candidate}_${counter}`.toLowerCase())) {
      counter++;
    }
    
    return `${candidate}_${counter}`;
  }

  suggestAlternativeNames(name: string, existingNames: string[], count: number = 3): string[] {
    const suggestions: string[] = [];
    let attempt = 1;
    
    // Basic sanitization
    let base = name.replace(/[^a-zA-Z0-9_]/g, '_');
    base = base.replace(/_+/g, '_').replace(/^_+|_+$/g, '');
    
    if (!base || !/[a-zA-Z]/.test(base)) {
       base = 'field';
    }
    
    // Remove trailing numbers to restart counting if needed
    base = base.replace(/_\d+$/, '');

    while (suggestions.length < count && attempt < 100) {
        const candidate = `${base}_${attempt}`;
        if (!existingNames.includes(candidate) && !suggestions.includes(candidate)) {
            suggestions.push(candidate);
        }
        attempt++;
    }
    return suggestions;
  }
}

export const variableValidationService = new VariableValidationService();
