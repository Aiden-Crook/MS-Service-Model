import JSZip from 'jszip';
import { XMLParser } from 'fast-xml-parser';
import { generateId } from '@/lib/utils';
import { FormSchema, FormPage, FormWorkflow, FormField, FormSection, FormColumn, WorkflowAction, WorkflowActionType, FieldType, FormCondition, ConditionRule } from '@/types/form-builder';

export interface SmartIQDataSource {
  id: string;
  name: string;
  type: string;
  config: Record<string, unknown>;
}

export interface SmartIQImportResult {
  form: FormSchema;
  projectInfo: {
    guid: string;
    name: string;
    version: string;
  };
  warnings: string[];
  dataSources: SmartIQDataSource[];
}

export interface ValidationReport {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  stats: {
    pages: number;
    questions: number;
    dataSources: number;
    workflows: number;
  };
  compatibilityScore: number; // 0-100
  preview: {
    name: string;
    version: string;
  };
}

// SmartIQ Type IDs (Inferred/Standard)
const SMARTIQ_TYPES: Record<string, string> = {
  '1': 'text',        // Label / Text
  '3': 'text',        // Text Box
  '4': 'checkbox',    // Checkbox
  '5': 'radio',       // Radio Group
  '6': 'select',      // Dropdown
  '7': 'text',        // Single Line Text
  '8': 'section',     // Label / Group
  '11': 'file',       // File Upload
  '14': 'datasource', // Data Source
  '15': 'label',      // Label / Spacer
  '16': 'hidden',     // Logic / Calculation (Hidden)
  '21': 'label',      // Validation Message / Instruction
  '22': 'file',       // File Upload
};

export class SmartIQConverter {
  private parser: XMLParser;

  constructor() {
    this.parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: "@_",
      isArray: (name) => {
        return ['Question', 'Answer', 'Page', 'Group', 'Fragment', 'BookmarkGroup', 'State', 'Transition', 'Action', 'Escalation'].indexOf(name) !== -1;
      }
    });
  }

  async validate(file: File): Promise<ValidationReport> {
    try {
      const result = await this.convert(file);
      
      let questionCount = 0;
      result.form.pages.forEach((p: FormPage) => {
        p.sections.forEach((s) => {
          s.columns.forEach((c) => {
             const countFields = (fields: unknown[]): number => {
                let count = 0;
                for (const f of fields) {
                    count++;
                    if (typeof f === 'object' && f !== null && 'children' in f && Array.isArray(f.children)) {
                        count += countFields(f.children);
                    }
                }
                return count;
             };
             questionCount += countFields(c.fields);
          });
        });
      });

      const score = Math.max(0, 100 - result.warnings.length);

      return {
        isValid: true,
        errors: [],
        warnings: result.warnings,
        stats: {
          pages: result.form.pages.length,
          questions: questionCount,
          dataSources: result.dataSources.length,
          workflows: result.form.workflows.length
        },
        compatibilityScore: score,
        preview: {
          name: result.projectInfo.name,
          version: result.projectInfo.version
        }
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error during validation';
      return {
        isValid: false,
        errors: [errorMessage],
        warnings: [],
        stats: {
          pages: 0,
          questions: 0,
          dataSources: 0,
          workflows: 0
        },
        compatibilityScore: 0,
        preview: {
          name: 'Unknown',
          version: '0.0.0'
        }
      };
    }
  }

  async convert(file: File): Promise<SmartIQImportResult> {
    const zip = new JSZip();
    const contents = await zip.loadAsync(file);
    
    // Find the main XML definition file
    let definitionXml: string | null = null;
    let definitionFileName: string | null = null;

    for (const [filename, fileData] of Object.entries(contents.files)) {
      if (filename.endsWith('.xml') && !fileData.dir) {
        const text = await fileData.async('string');
        if (text.includes('<Intelledox_TemplateFile')) {
          definitionXml = text;
          definitionFileName = filename;
          break;
        }
      }
    }

    if (!definitionXml) {
      throw new Error('Invalid SmartIQ Package: No definition XML found.');
    }

    const result = this.parser.parse(definitionXml);
    const template = result.Intelledox_TemplateFile;
    const header = template.HeaderInfo;
    const wizard = template.WizardInfo;

    const warnings: string[] = [];

    const now = new Date().toISOString();
    const formSchema: FormSchema = {
      id: header.TemplateGuid || generateId(),
      name: header.Name || 'Imported SmartIQ Form',
      version: '1.0.0',
      pages: [],
      variables: [],
      workflows: [],
      settings: {
        theme: 'light',
        layout: 'standard',
        allowAnonymous: true,
        saveProgress: false,
        publicAccess: true,
        submitButtonText: 'Submit',
        customCss: `/* Imported from SmartIQ - Original GUID: ${header.TemplateGuid} */`
      },
      createdAt: now,
      updatedAt: now
    };

    const dataSources: SmartIQDataSource[] = [];
    
    // Check DataObjects
    if (template.DataObjects && template.DataObjects.DataObject) {
        const objects = Array.isArray(template.DataObjects.DataObject) 
            ? template.DataObjects.DataObject 
            : [template.DataObjects.DataObject];
        
        for (const obj of objects) {
            dataSources.push({
                id: obj['@_Guid'],
                name: obj['@_Name'],
                type: 'api',
                config: {
                   smartIqType: obj['@_Type'],
                   originalId: obj['@_Id']
                }
            });
        }
    }

    // Check DataConnections (Another common location)
    if (template.DataConnections && template.DataConnections.DataConnection) {
        const connections = Array.isArray(template.DataConnections.DataConnection) 
            ? template.DataConnections.DataConnection 
            : [template.DataConnections.DataConnection];
            
         for (const conn of connections) {
            dataSources.push({
                id: conn['@_Guid'] || generateId(),
                name: conn['@_Name'],
                type: 'api',
                config: {
                   connectionString: conn['@_ConnectionString'],
                   provider: conn['@_ProviderName']
                }
            });
        }
    }

    const workflows: FormWorkflow[] = [];
    
    const extractTransitions = (node: Record<string, unknown>): Record<string, unknown>[] => {
        let transitions: Record<string, unknown>[] = [];
        
        const transitionsNode = node.Transitions as Record<string, unknown> | undefined;
        if (transitionsNode && transitionsNode.Transition) {
             const transitionList = Array.isArray(transitionsNode.Transition) 
                ? transitionsNode.Transition 
                : [transitionsNode.Transition];
             transitions = [...transitions, ...transitionList];
        }
        
        const statesNode = node.States as Record<string, unknown> | undefined;
        if (statesNode && statesNode.State) {
             const stateList = Array.isArray(statesNode.State) 
                ? statesNode.State 
                : [statesNode.State];
             
             for (const state of stateList) {
                 transitions = [...transitions, ...extractTransitions(state as Record<string, unknown>)];
             }
        }

        const workflowNode = node.Workflow as Record<string, unknown> | undefined;
        if (workflowNode) {
            transitions = [...transitions, ...extractTransitions(workflowNode)];
        }
        
        return transitions;
    };

    const allTransitions = extractTransitions(template);
    
    for (const t of allTransitions) {
         const workflow = this.mapTransitionToWorkflow(t, warnings);
         if (workflow) {
             workflows.push(workflow);
         }
    }
    
    // Add Workflows to Schema
    formSchema.workflows = workflows;

    const bookmarkGroups = wizard.BookmarkGroup 
        ? (Array.isArray(wizard.BookmarkGroup) ? wizard.BookmarkGroup : [wizard.BookmarkGroup])
        : [];

    let pageOrder = 0;
    let sectionOrder = 0;
    for (const bg of bookmarkGroups) {
      try {
        const pageTitle = bg['@_Name'] || 'Untitled Page';
        const pageId = `page-${bg['@_Guid'] || generateId()}`;
        
        const page: FormPage = {
          id: pageId,
          name: pageTitle.toLowerCase().replace(/\s+/g, '-'),
          title: pageTitle,
          order: pageOrder++,
          sections: []
        };

        const questions = bg.Question 
            ? (Array.isArray(bg.Question) ? bg.Question : [bg.Question])
            : [];
            
        if (questions.length > 0) {
            const defaultSection: FormSection = {
                id: `section-${generateId()}`,
                name: 'general',
                title: 'General',
                order: sectionOrder++,
                layout: 'single',
                columns: [
                    {
                        id: `col-${generateId()}`,
                        width: '1fr',
                        fields: [],
                        order: 0
                    }
                ]
            };

            for (const q of questions) {
                const field = this.mapQuestionToField(q, warnings);
                if (field) {
                    defaultSection.columns[0].fields.push(field as FormField);
                }
            }
            
            if (defaultSection.columns[0].fields.length > 0) {
                page.sections.push(defaultSection);
            }
        }

        const groups = bg.Group 
            ? (Array.isArray(bg.Group) ? bg.Group : [bg.Group])
            : [];
            
        for (const g of groups) {
            const section = this.mapGroupToFormSection(g, warnings);
            if (section) {
                page.sections.push(section);
            }
        }

        if (page.sections.length === 0) {
           const fallbackSection: FormSection = {
              id: `section-${generateId()}`,
              name: 'main-section',
              title: 'Main Section',
              order: sectionOrder++,
              layout: 'single',
              columns: [{ id: `col-${generateId()}`, width: '1fr', fields: [], order: 0 }]
           };
           page.sections.push(fallbackSection);
        }
        
        formSchema.pages.push(page);
      } catch (err: unknown) {
          const errorMessage = err instanceof Error ? err.message : 'Unknown error';
          warnings.push(`Failed to parse page "${bg['@_Name']}": ${errorMessage}`);
      }
    }

    // Fallback if no BookmarkGroups found (Flat structure?)
    if (formSchema.pages.length === 0) {
         // Try to find top level questions in WizardInfo?
         // (Not common in SmartIQ XML structure, but possible fallback)
    }

    return {
      form: formSchema,
      projectInfo: {
        guid: header.TemplateGuid,
        name: header.Name,
        version: template['@_version']
      },
      warnings,
      dataSources
    };
  }

  private mapTransitionToWorkflow(t: Record<string, unknown>, warnings: string[]): FormWorkflow {
    const id = t['@_Guid'] as string || generateId();
    const name = t['@_Name'] as string || 'Untitled Workflow';
    
    const trigger = {
        type: 'form_submit' as const,
        config: {}
    };

    const actions: unknown[] = [];
    
    if (t.Actions && typeof t.Actions === 'object') {
      const actionsObj = t.Actions as Record<string, unknown>;
      if (actionsObj.Action) {
        const actionList = Array.isArray(actionsObj.Action) ? actionsObj.Action : [actionsObj.Action];
        for (const a of actionList) {
            const action = this.mapAction(a as Record<string, unknown>, warnings);
            if (action) {
                actions.push(action);
            }
        }
      }
    }

    if (t['@_ToStateId']) {
    }

    return {
        id,
        name,
        trigger,
        actions: actions as FormWorkflow['actions'],
        enabled: true
    };
  }

  private mapAction(a: Record<string, unknown>, warnings: string[]): WorkflowAction | null {
      const typeId = a['@_TypeId'] as string;
      const guid = (a['@_Guid'] as string) || generateId();
      const name = a['@_Name'] as string;

      let type: WorkflowActionType = 'script';
      const config: Record<string, unknown> = {};

      if (typeId === '1') {
          type = 'send_email';
          config.to = '{{user.email}}';
          config.subject = `Form Submission: ${name}`;
          config.body = 'Please find attached...';
      } else if (typeId === '3') {
          type = 'generate_document';
          config.format = 'pdf';
          config.templateId = '';
      } else if (typeId === '5') {
          type = 'redirect';
          config.url = 'https://example.com';
      } else {
          warnings.push(`Unknown Action Type ID: ${typeId} for action "${name}". Mapped to generic script.`);
          config.originalType = typeId;
          config.smartIqProperties = a;
      }

      return {
          id: guid,
          type,
          config: config as WorkflowAction['config']
      };
  }

  private mapGroupToFormSection(g: Record<string, unknown>, warnings: string[]): FormSection {
    const id = `section-${(g['@_Guid'] as string) || generateId()}`;
    const label = (g['@_Name'] as string) || 'Untitled Section';
    
    const fields: FormField[] = [];
    
    const questions = g.Question || [];
    const questionList = Array.isArray(questions) ? questions : [questions];
    for (const q of questionList) {
        const field = this.mapQuestionToField(q as Record<string, unknown>, warnings);
        if (field) {
            fields.push(field);
        }
    }
    
    const groups = g.Group || [];
    const groupList = Array.isArray(groups) ? groups : [groups];
    for (const subG of groupList) {
        const subFields = this.flattenGroupToFields(subG as Record<string, unknown>, warnings);
        fields.push(...subFields);
    }

    return {
        id,
        name: label.toLowerCase().replace(/\s+/g, '-'),
        title: label,
        order: 0,
        layout: 'single',
        columns: [
            {
                id: `col-${generateId()}`,
                width: '1fr',
                fields,
                order: 0
            }
        ]
    };
  }

  private flattenGroupToFields(g: Record<string, unknown>, warnings: string[]): FormField[] {
    const id = `field-group-${(g['@_Guid'] as string) || generateId()}`;
    const label = (g['@_Name'] as string) || 'Untitled Group';
    
    const fields: FormField[] = [];
    
    fields.push({
        id,
        name: label.toLowerCase().replace(/\s+/g, '-'),
        label,
        type: 'label',
        required: false,
        order: 0,
        properties: {},
        validation: {}
    });
    
    const questions = g.Question || [];
    const questionList = Array.isArray(questions) ? questions : [questions];
    for (const q of questionList) {
        const field = this.mapQuestionToField(q as Record<string, unknown>, warnings);
        if (field) {
            fields.push(field);
        }
    }
    
    const groups = g.Group || [];
    const groupList = Array.isArray(groups) ? groups : [groups];
    for (const subG of groupList) {
        const subFields = this.flattenGroupToFields(subG as Record<string, unknown>, warnings);
        fields.push(...subFields);
    }

    return fields;
  }

  private mapQuestionToField(q: Record<string, unknown>, warnings: string[]): FormField {
    const typeId = q['@_TypeId'] as string;
    let type = SMARTIQ_TYPES[typeId] as FieldType;
    const label = q['@_Text'] as string || 'Untitled Question';
    
    if (!type) {
        warnings.push(`Unknown SmartIQ Type ID: ${typeId} for question "${label}". Defaulting to text.`);
        type = 'text' as FieldType;
    }

    const id = `field-${(q['@_Guid'] as string) || generateId()}`;
    const helpText = q['@_HelpText'] as string;
    const isHidden = q['@_Visibility'] === 'False';
    const isMandatory = q['@_Mandatory'] === '1' || q['@_Mandatory'] === '2';
    const validationMessage = q['@_ValidationMessage'] as string;
    const regex = q['@_Regex'] as string;

    if (isHidden) {
        type = 'hidden';
    }

    const conditions = this.parseConditions(q, warnings);

    const baseField: FormField = {
      id,
      name: label.toLowerCase().replace(/\s+/g, '-'),
      type,
      label,
      required: isMandatory,
      description: helpText,
      placeholder: q['@_Watermark'] as string,
      defaultValue: q['@_DefaultValue'],
      order: 0,
      properties: {},
      validation: {
        message: validationMessage,
        pattern: regex
      },
      conditions: conditions.length > 0 ? conditions : undefined
    };

    if (type === 'section' || type === 'label') {
        return {
            id,
            name: label.toLowerCase().replace(/\s+/g, '-'),
            type: 'label',
            label,
            required: false,
            order: 0,
            properties: {
                text: label
            },
            validation: {}
        };
    }

    if (type === 'datasource') {
        const dataSourceId = q['@_DataObjectGuid'] as string;
        
        return {
            ...baseField,
            type: 'select',
            properties: {
                dataSource: {
                    type: 'global',
                    dataSourceId: dataSourceId,
                    mapping: {
                        label: (q['@_DisplayField'] as string) || 'Name',
                        value: (q['@_ValueField'] as string) || 'Id'
                    }
                }
            }
        };
    }

    if (type === 'select' || type === 'radio' || type === 'checkbox') {
        const answers = q.Answer || [];
        const answerList = Array.isArray(answers) ? answers : [answers];
        const options = answerList.map((a: unknown) => ({
            label: (a as Record<string, string>)['@_DisplayText'] || (a as Record<string, string>)['@_Name'],
            value: (a as Record<string, string>)['@_TagValue'] || (a as Record<string, string>)['@_Name']
        }));

        return {
            ...baseField,
            type,
            properties: {
                options
            }
        };
    }
    
    return baseField;
  }

  private parseConditions(q: Record<string, unknown>, warnings: string[]): FormCondition[] {
    const conditions: FormCondition[] = [];
    
    const visibilityRulesNode = q.VisibilityRules as Record<string, unknown> | undefined;
    if (visibilityRulesNode && visibilityRulesNode.Rule) {
      const rules = Array.isArray(visibilityRulesNode.Rule) 
        ? visibilityRulesNode.Rule 
        : [visibilityRulesNode.Rule];
      
      for (const rule of rules) {
        try {
          const condition = this.parseRule(rule as Record<string, unknown>, 'show');
          if (condition) {
            conditions.push({
              type: 'show',
              rules: [condition]
            });
          }
        } catch (e) {
          warnings.push(`Failed to parse visibility rule for field: ${(e as Error).message}`);
        }
      }
    }
    
    const calculationNode = q.Calculation as Record<string, unknown> | undefined;
    if (calculationNode && calculationNode.Expression) {
      try {
        const calcCondition = this.parseCalculationExpression(calculationNode.Expression);
        if (calcCondition) {
          conditions.push({
            type: 'set_value',
            value: calcCondition
          } as FormCondition);
        }
      } catch (e) {
        warnings.push(`Failed to parse calculation for field: ${(e as Error).message}`);
      }
    }
    
    const fragmentsNode = q.Fragments as Record<string, unknown> | undefined;
    if (fragmentsNode && fragmentsNode.Fragment) {
      const fragments = Array.isArray(fragmentsNode.Fragment) 
        ? fragmentsNode.Fragment 
        : [fragmentsNode.Fragment];
      
      for (const fragment of fragments) {
        const fragmentObj = fragment as Record<string, unknown>;
        if (fragmentObj.Condition) {
          try {
            const conditionObj = Array.isArray(fragmentObj.Condition)
              ? { If: fragmentObj.Condition }
              : fragmentObj.Condition as Record<string, unknown>;
            const nestedCondition = this.parseNestedCondition(conditionObj);
            if (nestedCondition) {
              conditions.push(nestedCondition);
            }
          } catch (e) {
            warnings.push(`Failed to parse nested condition: ${(e as Error).message}`);
          }
        }
      }
    }
    
    return conditions;
  }

  private parseRule(rule: Record<string, unknown>, type: string): ConditionRule | null {
    if (!rule) return null;
    
    const fieldRef = rule['@_FieldGuid'] || rule['@_QuestionGuid'];
    const operator = rule['@_Operator'] || 'equals';
    const value = rule['@_Value'];
    
    return {
      field: fieldRef ? `field-${fieldRef as string}` : '',
      operator: this.mapOperator(operator as string),
      value
    };
  }

  private parseCalculationExpression(expression: unknown): string | null {
    if (!expression) return null;
    
    if (typeof expression === 'string') {
      return expression;
    }
    
    const expressionObj = expression as Record<string, unknown>;
    if (expressionObj['@_Formula']) {
      return expressionObj['@_Formula'] as string;
    }
    
    return null;
  }

  private parseNestedCondition(condition: Record<string, unknown>): FormCondition | null {
    if (!condition) return null;
    
    const result: FormCondition = {
      type: 'show',
      operator: 'and',
      rules: []
    };
    
    if (condition.If) {
      const ifConditions = Array.isArray(condition.If) ? condition.If : [condition.If];
      const rules = ifConditions
        .map((c: unknown) => this.parseRule(c as Record<string, unknown>, 'show'))
        .filter(Boolean) as ConditionRule[];
      result.rules = rules;
    }
    
    return result;
  }

  private mapOperator(smartIqOperator: string): string {
    const operatorMap: Record<string, string> = {
      'Equals': 'equals',
      'NotEquals': 'not_equals',
      'GreaterThan': 'greater_than',
      'LessThan': 'less_than',
      'GreaterThanOrEqual': 'greater_than_or_equal',
      'LessThanOrEqual': 'less_than_or_equal',
      'Contains': 'contains',
      'NotContains': 'not_contains',
      'IsEmpty': 'is_empty',
      'IsNotEmpty': 'is_not_empty',
      'StartsWith': 'starts_with',
      'EndsWith': 'ends_with'
    };
    
    return operatorMap[smartIqOperator] || smartIqOperator.toLowerCase();
  }
}
