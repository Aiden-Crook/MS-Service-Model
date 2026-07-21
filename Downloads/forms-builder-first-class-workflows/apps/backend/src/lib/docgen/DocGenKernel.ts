import { 
  DocGenKernelInterface, 
  DocGenTemplate, 
  DocGenResult, 
  DocGenOptions,
  DocGenFormat
} from '../../types/docgen.types';
import { DocxEngine } from './DocxEngine';
import { PdfEngine } from './PdfEngine';
import { AsposeEngine } from './AsposeEngine';
import { logger } from '../../utils/logger';
import { getStorageService } from '../../services/storage.service';
import Handlebars from 'handlebars';

/**
 * Represents a loaded document template, similar to Aspose.Words.Document.
 */
export class DocGenDocument {
  constructor(
    private kernel: DocGenKernel,
    public template: DocGenTemplate
  ) {}

  /**
   * Discovers variables in this document.
   */
  async getVariables(): Promise<string[]> {
    return this.kernel.discoverVariables(this.template);
  }

  /**
   * Executes mail merge / data binding and saves the result.
   */
  async save(data: Record<string, any>, options?: DocGenOptions): Promise<DocGenResult> {
    return this.kernel.generate(this.template, data, options);
  }
}

/**
 * DocGenKernel - The core document generation engine.
 */
export class DocGenKernel implements DocGenKernelInterface {
  private docxEngine: DocxEngine;
  private pdfEngine: PdfEngine;
  private asposeEngine: AsposeEngine;
  private storageService = getStorageService();

  constructor() {
    this.docxEngine = new DocxEngine();
    this.pdfEngine = new PdfEngine();
    this.asposeEngine = new AsposeEngine();
  }

  /**
   * Loads a template into a DocGenDocument object (Aspose-like API).
   */
  load(buffer: Buffer, format: DocGenFormat, name: string = 'template'): DocGenDocument {
    return new DocGenDocument(this, { buffer, format, name });
  }

  /**
   * Main entry point for document generation.
   */
  async generate(
    template: DocGenTemplate,
    data: Record<string, any>,
    options?: DocGenOptions
  ): Promise<DocGenResult> {
    logger.info(`[DocGenKernel] Generating ${template.format} document: ${template.name}`);

    // If Aspose is explicitly requested, or if we want it as a default for DOCX/PDF
    if (options?.engine === 'aspose') {
      return this.asposeEngine.generate(template, data, options);
    }

    switch (template.format) {
      case 'docx':
        return this.docxEngine.generate(template, data, options);
      
      case 'pdf':
        // If it's a PDF template, we might want to fill forms, 
        // but for now our kernel PdfEngine generates from scratch.
        return this.pdfEngine.generate(template, data, options);

      case 'html':
      case 'txt':
      case 'json':
      case 'xml':
      case 'md':
        return this.generateTextBased(template, data, options);

      default:
        throw new Error(`Unsupported format: ${template.format}`);
    }
  }

  /**
   * Discovers all variable placeholders in the template.
   */
  async discoverVariables(template: DocGenTemplate): Promise<string[]> {
    // Check for Aspose preference if available (e.g. via an environment variable or metadata)
    // For now, we'll allow explicit engine selection via a helper or assume kernel default
    
    switch (template.format) {
      case 'docx':
        return this.docxEngine.discoverVariables(template);
      
      case 'pdf':
        return this.pdfEngine.discoverVariables(template);

      case 'html':
      case 'txt':
      case 'json':
      case 'xml':
      case 'md':
        return this.discoverTextBasedVariables(template);

      default:
        return [];
    }
  }

  private async discoverTextBasedVariables(template: DocGenTemplate): Promise<string[]> {
    const content = template.buffer.toString('utf-8');
    const variables = new Set<string>();
    
    // Match {{var}} or {{#each var}} or {{#if var}} AND «var» (Microsoft Word field codes)
    const matches = content.matchAll(/(?:\{\{[\s#/]*([\w.]+)|«([\w.]+)»)/g);
    const helpers = ['each', 'if', 'unless', 'with', 'this', 'root', 'else', 'as', 'partial'];
    
    for (const match of matches) {
      const varName = match[1] || match[2];
      if (varName && !helpers.includes(varName)) {
        variables.add(varName);
      }
    }

    // Match TABLE START and TABLE END placeholders in both syntaxes
    const tableStartMatches = content.matchAll(/(?:\{\{\s*TABLE START\s+([\w.]+)\s*\}\}|«TABLESTART:([\w.]+)»)/gi);
    for (const match of tableStartMatches) {
      variables.add(match[1] || match[2]);
    }

    const tableEndMatches = content.matchAll(/(?:\{\{\s*TABLE END\s+([\w.]+)\s*\}\}|«TableEnd:([\w.]+)»)/gi);
    for (const match of tableEndMatches) {
      variables.add(match[1] || match[2]);
    }

    // Find imageCollage and other special placeholders
    const specialMatches = content.matchAll(/(?:\{\{\s*(imageCollage)\s*\}\}|«(imageCollage)»)/gi);
    for (const match of specialMatches) {
      variables.add(match[1] || match[2]);
    }

    return Array.from(variables);
  }

  /**
   * Handles text-based formats using Handlebars for templating.
   */
  private async generateTextBased(
    template: DocGenTemplate,
    data: Record<string, any>,
    options?: DocGenOptions
  ): Promise<DocGenResult> {
    const content = template.buffer.toString('utf-8');
    const hbTemplate = Handlebars.compile(content);
    const result = hbTemplate(data);
    const buffer = Buffer.from(result, 'utf-8');

    const filename = options?.filename || `generated-${Date.now()}-${template.name}`;
    const mimeType = this.getMimeType(template.format);

    const { url, key } = await this.storageService.upload(buffer, filename, mimeType);

    return {
      id: key,
      filename,
      url,
      key,
      size: buffer.length,
      mimeType,
    };
  }

  private getMimeType(format: DocGenFormat): string {
    switch (format) {
      case 'html': return 'text/html';
      case 'txt': return 'text/plain';
      case 'json': return 'application/json';
      case 'xml': return 'application/xml';
      case 'md': return 'text/markdown';
      default: return 'application/octet-stream';
    }
  }
}

// Export a singleton instance
export const docGenKernel = new DocGenKernel();
