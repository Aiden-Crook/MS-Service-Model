
import { XMLParser } from 'fast-xml-parser';
import * as fs from 'fs';
import * as path from 'path';

// --- Types ---
// (Same as before)
interface FormSchema {
  id: string;
  name: string;
  description: string;
  version: string;
  pages: FormPage[];
  variables: any[];
  workflows: any[];
  settings: any;
  createdAt: string;
  updatedAt: string;
}

interface FormPage {
  id: string;
  name: string;
  title: string;
  description?: string;
  order: number;
  sections: FormSection[];
}

interface FormSection {
  id: string;
  name: string;
  title: string;
  order: number;
  layout: any;
  columns: FormColumn[];
}

interface FormColumn {
  id: string;
  width: string;
  fields: FormField[];
}

interface FormField {
  id: string;
  name: string;
  label: string;
  type: string;
  placeholder?: string;
  required?: boolean;
  order: number;
  properties?: any;
  validation?: any;
}

// --- SmartIQ Mapping Helper ---

const SMARTIQ_TYPE_MAP: Record<string, string> = {
  '1': 'date', // Date
  '3': 'radio', 
  '4': 'file', // File Upload
  '5': 'number',
  '7': 'text',
  '8': 'hidden',
  '15': 'html',
  '21': 'hidden', // Validation Rule (often a hidden question that triggers validation)
  '25': 'button',
  '26': 'button', // Review / Submit button
};

function mapSmartIQType(typeId: string | number, displayType?: string | number): string {
  const tid = String(typeId);
  if (tid === '3') {
    if (String(displayType) === '2') return 'select';
    if (String(displayType) === '1') return 'checkbox';
    return 'radio';
  }
  return SMARTIQ_TYPE_MAP[tid] || 'text';
}

function cleanHtml(html: string): string {
  if (!html) return '';
  return html.replace(/<[^>]*>?/gm, '');
}

// Helper to extract regex pattern from SmartIQ validation rules
function extractValidationPattern(question: any): string | undefined {
  if (question.ValidationRules && question.ValidationRules.Or && question.ValidationRules.Or.vqRule) {
    const rules = Array.isArray(question.ValidationRules.Or.vqRule) 
      ? question.ValidationRules.Or.vqRule 
      : [question.ValidationRules.Or.vqRule];
    
    // Just pick the first regex for now as a basic validation
    const regexRule = rules.find((r: any) => r.RuleType === '2'); // 2 seems to be regex
    if (regexRule) return regexRule.Expression;
  }
  return undefined;
}

// --- Migration Logic ---

async function migrateSmartIQFile(filePath: string): Promise<FormSchema | null> {
  console.log(`Reading file: ${filePath}`);
  const xmlData = fs.readFileSync(filePath, 'utf8');

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '',
    isArray: (name) => ['BookmarkGroup', 'Question', 'Answer', 'Section', 'Column', 'Control', 'vqRule'].includes(name)
  });

  const parsed = parser.parse(xmlData);
  const root = parsed.Intelledox_TemplateFile;
  
  if (!root) {
    console.warn(`Skipping ${filePath}: Not a valid SmartIQ Template`);
    return null;
  }

  const header = root.HeaderInfo;
  console.log(`Converting Form: ${header.Name} (${header.TemplateGuid})`);

  const questionMap = new Map<string, any>();
  const wizardInfo = root.WizardInfo;
  const bookmarkGroups = wizardInfo.BookmarkGroup || [];

  // Index questions and collect validation rules
  const validationMap = new Map<string, any[]>();
  
  const indexQuestions = (groups: any[]) => {
      groups.forEach((group: any) => {
          if (group.Question) {
              const questions = Array.isArray(group.Question) ? group.Question : [group.Question];
              questions.forEach((q: any) => {
                  questionMap.set(q.Guid, q);
                  
                  // Collect validation rules from Type 21 (Validation) questions
                  if (q.TypeId === '21' && q.ValidationRules && q.ValidationRules.Or) {
                      const rules = Array.isArray(q.ValidationRules.Or.vqRule) 
                          ? q.ValidationRules.Or.vqRule 
                          : [q.ValidationRules.Or.vqRule];
                      
                      rules.forEach((rule: any) => {
                          if (rule.QID) {
                              const existing = validationMap.get(rule.QID) || [];
                              existing.push(rule);
                              validationMap.set(rule.QID, existing);
                          }
                      });
                  }
              });
          }
      });
  };
  indexQuestions(bookmarkGroups);

  // Extract Properties
  let emailMessage = 'A new form has been submitted.';
  if (wizardInfo.Properties && wizardInfo.Properties.Property) {
      const props = Array.isArray(wizardInfo.Properties.Property) ? wizardInfo.Properties.Property : [wizardInfo.Properties.Property];
      const emailProp = props.find((p: any) => p.Name === 'EmailMessage');
      if (emailProp) emailMessage = emailProp.Value;
  }

  const schema: FormSchema = {
    id: header.TemplateGuid,
    name: header.Name,
    description: `Imported from SmartIQ (Version ${header.Version})`,
    version: '1.0.0',
    pages: [],
    variables: [],
    workflows: [
        {
            id: 'wf_default_email',
            name: 'Email Notification',
            enabled: true,
            trigger: { type: 'form_submit', config: {} },
            actions: [
                {
                    id: 'act_email_admin',
                    type: 'email',
                    config: {
                        to: 'admin@example.com',
                        subject: `New Submission: ${header.Name}`,
                        message: emailMessage
                    }
                }
            ]
        }
    ],
    settings: {
      theme: 'light',
      layout: 'standard',
      submitButton: { text: 'Submit' }
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  let pageOrder = 0;
  for (const group of bookmarkGroups) {
    if (group.Name === 'Hidden') continue;

    const page: FormPage = {
      id: group.Guid || `page-${pageOrder}`,
      name: group.Name,
      title: group.Name,
      order: pageOrder++,
      sections: []
    };

    if (group.Layout && group.Layout.Section) {
        let sectionOrder = 0;
        
        const processLayoutSection = (iqSection: any) => {
            const formSection: FormSection = {
                id: iqSection.Guid || `section-${sectionOrder}`,
                name: iqSection.Title || `Section ${sectionOrder + 1}`,
                title: iqSection.Title || '',
                order: sectionOrder++,
                layout: { type: 'single', columns: 1 },
                columns: []
            };

            const iqColumns = iqSection.Column || [];
            iqColumns.forEach((iqCol: any, colIdx: number) => {
                const formColumn: FormColumn = {
                    id: iqCol.Guid || `col-${sectionOrder}-${colIdx}`,
                    width: '1fr',
                    fields: []
                };

                const layoutItems = iqCol.Layout || {};
                if (layoutItems.Control) {
                    const controls = Array.isArray(layoutItems.Control) ? layoutItems.Control : [layoutItems.Control];
                    controls.forEach((control: any, fieldIdx: number) => {
                        const question = questionMap.get(control.Guid);
                        if (question) {
                            const fieldType = mapSmartIQType(question.TypeId, question.DisplayType);
                            
                            // Skip Buttons (Type 25, 26) as they are usually navigation/actions
                            // 25 = Navigation Button (Next/Back)
                            // 26 = Action Button (Submit/Review)
                            if (['25', '26'].includes(String(question.TypeId))) return;
                            if (fieldType === 'button') return;
                            
                            // Skip hidden fields unless we find a use for them later
                            if (fieldType === 'hidden') return;

                            const field: FormField = {
                                id: control.Guid,
                                name: question.Text ? cleanHtml(question.Text).substring(0, 50).replace(/[^a-zA-Z0-9]/g, '') : `field_${control.Guid}`,
                                label: cleanHtml(question.Text) || 'Untitled',
                                type: fieldType,
                                required: question.Mandatory === '1',
                                order: fieldIdx,
                                properties: {},
                                validation: {}
                            };

                            // --- ENHANCEMENTS ---

                            // 1. Max Length
                            if (question.MaxLength && question.MaxLength !== '0') {
                                field.validation.maxLength = parseInt(question.MaxLength);
                            }

                            // 2. Options for Choice fields
                            if (['radio', 'select', 'checkbox'].includes(fieldType) && question.Answer) {
                                field.properties.options = question.Answer.map((ans: any) => ({
                                    label: ans.DisplayText || ans.Name,
                                    value: ans.TagValue || ans.Name
                                }));
                            }
                            
                            // 3. HTML Content
                            if (fieldType === 'html') {
                                field.properties.content = question.Text;
                                // If it's just a default value and text is empty (common in SmartIQ for static text)
                                if (!question.Text && question.DefaultValue) {
                                    field.properties.content = question.DefaultValue;
                                }
                                field.label = 'Instruction';
                            }

                            // 4. Help Text
                            if (question.HelpText) {
                                field.properties.helpText = question.HelpText;
                            }
                            
                            // 5. Default Value
                            if (question.DefaultValue && fieldType !== 'html') {
                                field.properties.defaultValue = question.DefaultValue;
                            }

                            // 6. Apply Validation Rules from Map
                            const rules = validationMap.get(control.Guid);
                            if (rules) {
                                rules.forEach((rule: any) => {
                                    if (rule.RuleType === '2') { // Regex
                                        field.validation.pattern = rule.Expression;
                                        // Try to determine if it's a specific type based on regex
                                        if (rule.Expression.includes('@')) field.properties.dataType = 'email';
                                        if (rule.Expression.includes('[0-9]')) field.properties.dataType = 'phone'; // Simple heuristic
                                    }
                                });
                            }

                            formColumn.fields.push(field);
                        }
                    });
                }
                if (formColumn.fields.length > 0) formSection.columns.push(formColumn);
            });
            if (formSection.columns.length > 0) page.sections.push(formSection);
        };

        const sections = Array.isArray(group.Layout.Section) ? group.Layout.Section : [group.Layout.Section];
        sections.forEach(processLayoutSection);
    }

    if (page.sections.length > 0) schema.pages.push(page);
  }

  return schema;
}

// --- Batch Execution ---

const SOURCE_DIR = 'c:/Users/crookAiden/Downloads/test-grok/SmartIQ/ixpkg';
const OUTPUT_DIR = 'c:/Users/crookAiden/Downloads/test-grok/apps/backend/migrated_forms';

async function batchMigrate() {
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  const projects = fs.readdirSync(SOURCE_DIR);
  
  for (const projectDir of projects) {
    const fullPath = path.join(SOURCE_DIR, projectDir);
    if (!fs.statSync(fullPath).isDirectory()) continue;

    const projectsXmlPath = path.join(fullPath, 'projects.xml');
    if (fs.existsSync(projectsXmlPath)) {
        const xmlData = fs.readFileSync(projectsXmlPath, 'utf8');
        const parser = new XMLParser({ attributeNamePrefix: '', ignoreAttributes: false });
        const parsed = parser.parse(xmlData);
        
        let projectGuid = '';
        if (parsed.Projects && parsed.Projects.Project) {
             const p = Array.isArray(parsed.Projects.Project) ? parsed.Projects.Project[0] : parsed.Projects.Project;
             projectGuid = p.Guid;
        }

        if (projectGuid) {
            const mainXmlPath = path.join(fullPath, `${projectGuid}.xml`);
            if (fs.existsSync(mainXmlPath)) {
                try {
                    const schema = await migrateSmartIQFile(mainXmlPath);
                    if (schema) {
                        const outPath = path.join(OUTPUT_DIR, `${projectGuid}.json`);
                        fs.writeFileSync(outPath, JSON.stringify(schema, null, 2));
                        console.log(`Saved: ${outPath}`);
                    }
                } catch (e) {
                    console.error(`Failed to migrate ${projectDir}:`, e);
                }
            } else {
                console.warn(`Main XML not found for ${projectDir} (Expected ${mainXmlPath})`);
            }
        }
    }
  }
}

batchMigrate().catch(console.error);
