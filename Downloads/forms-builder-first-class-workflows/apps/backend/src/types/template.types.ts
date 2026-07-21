export interface TemplateVariable {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date' | 'array' | 'object';
  defaultValue?: any;
  required: boolean;
  description?: string;
  validation?: {
    min?: number;
    max?: number;
    pattern?: string;
    enum?: any[];
  };
}

export interface ConditionalSection {
  id: string;
  condition: string;
  content: any;
}

export interface TemplateSection {
  id: string;
  type: 'header' | 'footer' | 'table' | 'chart' | 'text' | 'image' | 'conditional';
  order: number;
  content: any;
  formatting?: any;
  variables?: string[];
}

export interface DocumentTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  format: 'pdf' | 'docx' | 'both';
  variables: TemplateVariable[];
  sections: TemplateSection[];
  watermark?: any;
  pageBackground?: any;
  sourceFilePath?: string;
  metadata: {
    createdAt: Date;
    updatedAt: Date;
    createdBy: string;
    version: number;
    isPublic: boolean;
  };
}

export interface TemplateRenderOptions {
  templateId: string;
  data: Record<string, any>;
  format?: 'pdf' | 'docx';
  filename?: string;
}

export interface TemplatePreview {
  template: DocumentTemplate;
  previewData: Record<string, any>;
}
