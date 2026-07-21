import { DocumentTemplate, TemplateVariable, TemplateSection, ConditionalSection } from '../../types/template.types';
import { logger } from '../../utils/logger';
import { PdfEngine } from './PdfEngine';

export class TemplateEngine {
  private templates: Map<string, DocumentTemplate> = new Map();
  private pdfEngine: PdfEngine;

  constructor() {
    this.pdfEngine = new PdfEngine();
    this.loadBuiltInTemplates();
  }

  private loadBuiltInTemplates() {
    const invoiceTemplate: DocumentTemplate = {
      id: 'invoice-standard',
      name: 'Standard Invoice',
      description: 'Professional invoice template with line items, taxes, and totals',
      category: 'invoice',
      format: 'pdf',
      variables: [
        {
          name: 'invoiceNumber',
          type: 'string',
          required: true,
          description: 'Unique invoice identifier',
        },
        {
          name: 'invoiceDate',
          type: 'date',
          required: true,
          description: 'Invoice date',
        },
        {
          name: 'dueDate',
          type: 'date',
          required: true,
          description: 'Payment due date',
        },
        {
          name: 'customerName',
          type: 'string',
          required: true,
          description: 'Customer company or individual name',
        },
        {
          name: 'customerAddress',
          type: 'string',
          required: false,
          description: 'Customer billing address',
        },
        {
          name: 'items',
          type: 'array',
          required: true,
          description: 'Line items array',
          validation: {
            min: 1,
          },
        },
        {
          name: 'taxRate',
          type: 'number',
          required: false,
          defaultValue: 0.1,
          description: 'Tax rate as decimal (e.g., 0.1 for 10%)',
          validation: {
            min: 0,
            max: 1,
          },
        },
        {
          name: 'currency',
          type: 'string',
          required: false,
          defaultValue: '$',
          description: 'Currency symbol',
        },
        {
          name: 'notes',
          type: 'string',
          required: false,
          description: 'Additional notes or terms',
        },
        {
          name: 'logo',
          type: 'string',
          required: false,
          description: 'Company logo URL or base64',
        },
      ],
      sections: [
        {
          id: 'header',
          type: 'header',
          order: 1,
          content: {
            left: '{{invoiceNumber}}',
            center: 'INVOICE',
            right: 'Page {page}',
          },
        },
        {
          id: 'footer',
          type: 'footer',
          order: 2,
          content: {
            left: 'Payment due by {{dueDate}}',
            center: 'Page {page}',
            right: '{{invoiceDate}}',
          },
        },
        {
          id: 'items-table',
          type: 'table',
          order: 3,
          content: {
            columns: [
              { header: 'Item', width: 250 },
              { header: 'Quantity', width: 100 },
              { header: 'Price', width: 100 },
              { header: 'Total', width: 100 },
            ],
            rows: '{{items}}',
            headerBackground: '#4CAF50',
            alternateRows: true,
          },
          variables: ['items'],
        },
        {
          id: 'notes',
          type: 'text',
          order: 4,
          content: '{{notes}}',
          formatting: {
            size: 10,
            color: '#666666',
          },
          variables: ['notes'],
        },
      ],
      metadata: {
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: 'system',
        version: 1,
        isPublic: true,
      },
    };

    const reportTemplate: DocumentTemplate = {
      id: 'report-quarterly',
      name: 'Quarterly Report',
      description: 'Executive summary and performance metrics report',
      category: 'report',
      format: 'pdf',
      variables: [
        {
          name: 'reportTitle',
          type: 'string',
          required: true,
          description: 'Report title',
        },
        {
          name: 'reportPeriod',
          type: 'string',
          required: true,
          description: 'Time period covered (e.g., Q1 2024)',
        },
        {
          name: 'author',
          type: 'string',
          required: true,
          description: 'Report author or department',
        },
        {
          name: 'summary',
          type: 'string',
          required: true,
          description: 'Executive summary',
        },
        {
          name: 'metrics',
          type: 'array',
          required: true,
          description: 'Key performance metrics',
        },
        {
          name: 'charts',
          type: 'array',
          required: false,
          description: 'Charts to include',
        },
        {
          name: 'watermark',
          type: 'boolean',
          required: false,
          defaultValue: true,
          description: 'Add confidential watermark',
        },
      ],
      sections: [
        {
          id: 'header',
          type: 'header',
          order: 1,
          content: {
            left: '{{reportPeriod}}',
            center: '{{reportTitle}}',
            right: 'Page {page}',
          },
        },
        {
          id: 'summary',
          type: 'text',
          order: 2,
          content: '{{summary}}',
          formatting: {
            size: 12,
            color: '#333333',
          },
          variables: ['summary'],
        },
        {
          id: 'metrics-table',
          type: 'table',
          order: 3,
          content: {
            columns: [
              { header: 'Metric', width: 200 },
              { header: 'Value', width: 150 },
              { header: 'Change', width: 150 },
              { header: 'Target', width: 150 },
            ],
            rows: '{{metrics}}',
            headerBackground: '#2196F3',
            alternateRows: true,
          },
          variables: ['metrics'],
        },
      ],
      watermark: {
        text: 'CONFIDENTIAL',
        opacity: 0.1,
        position: 'diagonal',
      },
      pageBackground: {
        color: '#FAFAFA',
      },
      metadata: {
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: 'system',
        version: 1,
        isPublic: true,
      },
    };

    const proposalTemplate: DocumentTemplate = {
      id: 'proposal-service',
      name: 'Service Proposal',
      description: 'Professional service proposal with scope, timeline, and pricing',
      category: 'proposal',
      format: 'pdf',
      variables: [
        {
          name: 'proposalNumber',
          type: 'string',
          required: true,
          description: 'Proposal identifier',
        },
        {
          name: 'clientName',
          type: 'string',
          required: true,
          description: 'Client company or individual name',
        },
        {
          name: 'validUntil',
          type: 'date',
          required: true,
          description: 'Proposal expiration date',
        },
        {
          name: 'projectTitle',
          type: 'string',
          required: true,
          description: 'Project title',
        },
        {
          name: 'services',
          type: 'array',
          required: true,
          description: 'List of services to be provided',
        },
        {
          name: 'timeline',
          type: 'array',
          required: true,
          description: 'Project timeline milestones',
        },
        {
          name: 'totalCost',
          type: 'number',
          required: true,
          description: 'Total project cost',
        },
        {
          name: 'terms',
          type: 'string',
          required: false,
          description: 'Payment terms and conditions',
        },
      ],
      sections: [
        {
          id: 'header',
          type: 'header',
          order: 1,
          content: {
            left: 'PROPOSAL: {{proposalNumber}}',
            center: '{{projectTitle}}',
            right: 'Page {page}',
          },
        },
        {
          id: 'services-table',
          type: 'table',
          order: 2,
          content: {
            columns: [
              { header: 'Service', width: 250 },
              { header: 'Description', width: 200 },
              { header: 'Duration', width: 100 },
              { header: 'Cost', width: 100 },
            ],
            rows: '{{services}}',
            headerBackground: '#9C27B0',
            alternateRows: true,
          },
          variables: ['services'],
        },
        {
          id: 'timeline-table',
          type: 'table',
          order: 3,
          content: {
            columns: [
              { header: 'Milestone', width: 200 },
              { header: 'Description', width: 250 },
              { header: 'Due Date', width: 150 },
            ],
            rows: '{{timeline}}',
            headerBackground: '#FF9800',
            alternateRows: true,
          },
          variables: ['timeline'],
        },
      ],
      watermark: {
        text: 'DRAFT',
        opacity: 0.08,
        position: 'diagonal',
      },
      metadata: {
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: 'system',
        version: 1,
        isPublic: true,
      },
    };

    this.templates.set(invoiceTemplate.id, invoiceTemplate);
    this.templates.set(reportTemplate.id, reportTemplate);
    this.templates.set(proposalTemplate.id, proposalTemplate);

    logger.info(`Loaded ${this.templates.size} built-in templates`);
  }

  getTemplate(templateId: string): DocumentTemplate | undefined {
    return this.templates.get(templateId);
  }

  getAllTemplates(): DocumentTemplate[] {
    return Array.from(this.templates.values());
  }

  getTemplatesByCategory(category: string): DocumentTemplate[] {
    return Array.from(this.templates.values()).filter(
      (template) => template.category === category
    );
  }

  createTemplate(template: DocumentTemplate): DocumentTemplate {
    template.id = `custom-${Date.now()}`;
    template.metadata = {
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: 'user',
      version: 1,
      isPublic: false,
    };

    this.templates.set(template.id, template);
    logger.info(`Created new template: ${template.id}`);

    return template;
  }

  updateTemplate(templateId: string, updates: Partial<DocumentTemplate>): DocumentTemplate | null {
    const template = this.templates.get(templateId);

    if (!template) {
      return null;
    }

    const updatedTemplate = {
      ...template,
      ...updates,
      id: templateId,
      metadata: {
        ...template.metadata,
        updatedAt: new Date(),
        version: template.metadata.version + 1,
      },
    };

    this.templates.set(templateId, updatedTemplate);
    logger.info(`Updated template: ${templateId}`);

    return updatedTemplate;
  }

  deleteTemplate(templateId: string): boolean {
    const deleted = this.templates.delete(templateId);

    if (deleted) {
      logger.info(`Deleted template: ${templateId}`);
    }

    return deleted;
  }

  validateTemplateData(templateId: string, data: Record<string, any>): { valid: boolean; errors: string[] } {
    const template = this.templates.get(templateId);

    if (!template) {
      return { valid: false, errors: [`Template not found: ${templateId}`] };
    }

    const errors: string[] = [];

    for (const variable of template.variables) {
      const value = data[variable.name];

      if (variable.required && (value === undefined || value === null)) {
        errors.push(`Required variable missing: ${variable.name}`);
        continue;
      }

      if (value !== undefined && value !== null) {
        if (variable.type === 'string' && typeof value !== 'string') {
          errors.push(`Variable '${variable.name}' must be a string`);
        }

        if (variable.type === 'number' && typeof value !== 'number') {
          errors.push(`Variable '${variable.name}' must be a number`);
        }

        if (variable.type === 'boolean' && typeof value !== 'boolean') {
          errors.push(`Variable '${variable.name}' must be a boolean`);
        }

        if (variable.type === 'array' && !Array.isArray(value)) {
          errors.push(`Variable '${variable.name}' must be an array`);
        }

        if (variable.validation) {
          const { min, max, pattern } = variable.validation;

          if (min !== undefined && typeof value === 'number' && value < min) {
            errors.push(`Variable '${variable.name}' must be at least ${min}`);
          }

          if (max !== undefined && typeof value === 'number' && value > max) {
            errors.push(`Variable '${variable.name}' must be at most ${max}`);
          }

          if (pattern && typeof value === 'string' && !new RegExp(pattern).test(value)) {
            errors.push(`Variable '${variable.name}' does not match required pattern`);
          }
        }
      }
    }

    return { valid: errors.length === 0, errors };
  }

  renderTemplate(templateId: string, data: Record<string, any>, format: 'pdf' | 'docx' = 'pdf') {
    const template = this.templates.get(templateId);

    if (!template) {
      throw new Error(`Template not found: ${templateId}`);
    }

    const validation = this.validateTemplateData(templateId, data);

    if (!validation.valid) {
      throw new Error(`Template data validation failed: ${validation.errors.join(', ')}`);
    }

    logger.info(`Rendering template: ${templateId}`);

    if (template.sourceFilePath) {
      const sourceExt = template.sourceFilePath.split('.').pop()?.toLowerCase();

      if (sourceExt === 'docx') {
        const { DocxEngine } = require('./DocxEngine');
        const docxEngine = new DocxEngine();

        return docxEngine.generate(
          { name: template.name, buffer: require('fs').readFileSync(template.sourceFilePath) },
          data,
          { filename: `${template.name.replace(/\s+/g, '-').toLowerCase()}-${Date.now()}.${format}` }
        );
      } else if (sourceExt === 'pdf') {
        return this.pdfEngine.generate(null, data, {
          filename: `${template.name.replace(/\s+/g, '-').toLowerCase()}-${Date.now()}.${format}`,
        });
      }
    }

    const renderData = this.substituteVariables(template, data);

    return this.pdfEngine.generate(null, renderData, {
      filename: `${template.name.replace(/\s+/g, '-').toLowerCase()}-${Date.now()}.${format}`,
    });
  }

  private substituteVariables(template: DocumentTemplate, data: Record<string, any>): any {
    const substitute = (value: any): any => {
      if (typeof value === 'string') {
        const curlyBraceMatch = value.match(/^\{\{(\w+)\}\}$/);
        const angleBracketMatch = value.match(/^«(\w+)»$/);
        const doubleAngleBracketMatch = value.match(/^<<(\w+)>>$/);
        
        const fullMatch = curlyBraceMatch || angleBracketMatch || doubleAngleBracketMatch;
        if (fullMatch) {
          const variableName = fullMatch[1];
          return data[variableName] !== undefined ? data[variableName] : value;
        }
        
        return value
          .replace(/\{\{(\w+)\}\}/g, (match, variableName) => {
            return data[variableName] !== undefined ? String(data[variableName]) : match;
          })
          .replace(/«(\w+)»/g, (match, variableName) => {
            return data[variableName] !== undefined ? String(data[variableName]) : match;
          })
          .replace(/<<(\w+)>>/g, (match, variableName) => {
            return data[variableName] !== undefined ? String(data[variableName]) : match;
          });
      }

      if (Array.isArray(value)) {
        return value.map(substitute);
      }

      if (typeof value === 'object' && value !== null) {
        const result: any = {};

        for (const [key, val] of Object.entries(value)) {
          result[key] = substitute(val);
        }

        return result;
      }

      return value;
    };

    const renderData: any = {
      title: data.projectTitle || data.reportTitle || data.invoiceNumber || 'Document',
      subtitle: template.name,
      date: new Date().toLocaleDateString(),
    };

    for (const section of template.sections) {
      if (section.type === 'header') {
        renderData.header = substitute(section.content);
      } else if (section.type === 'footer') {
        renderData.footer = substitute(section.content);
      } else if (section.type === 'table') {
        renderData.tables = [substitute(section.content)];
      } else if (section.type === 'chart') {
        renderData.charts = data.charts || [];
      } else if (section.type === 'conditional') {
        if (this.evaluateCondition(section.content.condition, data)) {
          if (!renderData.conditionals) {
            renderData.conditionals = [];
          }
          renderData.conditionals.push(substitute(section.content.content));
        }
      }
    }

    if (template.watermark && data.watermark !== false) {
      renderData.watermark = template.watermark;
    }

    if (template.pageBackground) {
      renderData.pageBackground = template.pageBackground;
    }

    return renderData;
  }

  getTemplatePreview(templateId: string): Record<string, any> {
    const template = this.templates.get(templateId);

    if (!template) {
      throw new Error(`Template not found: ${templateId}`);
    }

    const previewData: Record<string, any> = {};

    for (const variable of template.variables) {
      previewData[variable.name] = variable.defaultValue !== undefined
        ? variable.defaultValue
        : this.getExampleValue(variable, template);
    }

    return previewData;
  }

  private getExampleValue(variable: TemplateVariable, template: DocumentTemplate): any {
    switch (variable.type) {
      case 'string':
        return `Example ${variable.name}`;
      case 'number':
        return variable.validation?.min || 100;
      case 'boolean':
        return true;
      case 'date':
        return new Date().toISOString().split('T')[0];
      case 'array':
        const tableSection = template.sections.find(s => s.type === 'table' && s.variables?.includes(variable.name));
        if (tableSection) {
          const colCount = (tableSection.content as any).columns?.length || 3;
          return [
            Array(colCount).fill(0).map((_, i) => `Data 1-${i + 1}`),
            Array(colCount).fill(0).map((_, i) => `Data 2-${i + 1}`),
            Array(colCount).fill(0).map((_, i) => `Data 3-${i + 1}`),
          ];
        }
        return ['Example item 1', 'Example item 2'];
      case 'object':
        return { key: 'value' };
      default:
        return null;
    }
  }

  private evaluateCondition(condition: string, data: Record<string, any>): boolean {
    try {
      const evalFn = new Function('data', `with(data) { return ${condition}; }`);
      return !!evalFn(data);
    } catch (error) {
      logger.error(`Failed to evaluate condition: ${condition}`, error);
      return false;
    }
  }
}
