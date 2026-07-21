import { v4 as uuidv4 } from 'uuid';
import * as fs from 'fs/promises';
import * as path from 'path';

interface ParsedSection {
  type: 'text' | 'table' | 'header' | 'footer';
  content: any;
  order: number;
}

interface ParsedDocument {
  name: string;
  sections: ParsedSection[];
  variables: Array<{
    name: string;
    type: 'string' | 'number' | 'date' | 'boolean' | 'array' | 'object';
    required: boolean;
    description: string;
    defaultValue?: any;
  }>;
  sourceFilePath?: string;
}

export class DocumentParser {
  private static extractPlaceholders(text: string): string[] {
    const matches: string[] = [];
    
    const curlyBraceMatches = text.match(/\{\{(\w+)\}\}/g);
    if (curlyBraceMatches) {
      matches.push(...curlyBraceMatches.map(m => m.replace(/[{}]/g, '')));
    }
    
    const angleBracketMatches = text.match(/«(\w+)»/g);
    if (angleBracketMatches) {
      matches.push(...angleBracketMatches.map(m => m.replace(/[«»]/g, '')));
    }
    
    const doubleAngleBracketMatches = text.match(/<<(\w+)>>/g);
    if (doubleAngleBracketMatches) {
      matches.push(...doubleAngleBracketMatches.map(m => m.replace(/[<>]/g, '')));
    }
    
    return matches.filter((v, i, a) => a.indexOf(v) === i);
  }

  private static inferVariableType(name: string): 'string' | 'number' | 'date' | 'boolean' | 'array' | 'object' {
    const lowerName = name.toLowerCase();
    
    if (lowerName.includes('date') || lowerName.includes('time')) {
      return 'date';
    }
    if (lowerName.includes('amount') || lowerName.includes('price') || lowerName.includes('total') || 
        lowerName.includes('quantity') || lowerName.includes('count') || lowerName.includes('number')) {
      return 'number';
    }
    if (lowerName.includes('is') || lowerName.includes('has') || lowerName.includes('should')) {
      return 'boolean';
    }
    if (lowerName.includes('items') || lowerName.includes('list') || lowerName.includes('rows')) {
      return 'array';
    }
    if (lowerName.includes('data') || lowerName.includes('config') || lowerName.includes('settings')) {
      return 'object';
    }
    
    return 'string';
  }

  static parseTextContent(text: string, defaultName: string): ParsedDocument {
    const sections: ParsedSection[] = [];
    const variables: Array<{
      name: string;
      type: 'string' | 'number' | 'date' | 'boolean' | 'array' | 'object';
      required: boolean;
      description: string;
      defaultValue?: any;
    }> = [];
    
    const lines = text.split('\n').filter(line => line.trim());
    let order = 1;
    const foundVariables = new Set<string>();
    
    for (const line of lines) {
      if (line.trim().length === 0) continue;
      
      const trimmedLine = line.trim();
      
      if (trimmedLine.match(/^(#{1,6}\s|Title:|Subject:|From:|To:|Date:|Header:)/i)) {
        const headerText = trimmedLine
          .replace(/^#{1,6}\s/, '')
          .replace(/^(Title:|Subject:|From:|To:|Date:|Header:)\s*/i, '');
        
        sections.push({
          type: 'header',
          content: headerText,
          order: order++,
        });
      } else if (trimmedLine.match(/\|.*\|/) && trimmedLine.split('|').length > 3) {
        const headers = trimmedLine.split('|').filter(h => h.trim());
        const columns = headers.map(h => ({ header: h.trim(), width: 150 }));
        
        sections.push({
          type: 'table',
          content: {
            columns,
            rows: [],
            headerBackground: '#4CAF50',
            alternateRows: true,
          },
          order: order++,
        });
      } else {
        sections.push({
          type: 'text',
          content: trimmedLine,
          order: order++,
        });
      }
      
      const placeholders = this.extractPlaceholders(trimmedLine);
      for (const varName of placeholders) {
        if (!foundVariables.has(varName)) {
          foundVariables.add(varName);
          variables.push({
            name: varName,
            type: this.inferVariableType(varName),
            required: false,
            description: `Variable: ${varName}`,
          });
        }
      }
    }
    
    return {
      name: defaultName,
      sections,
      variables,
    };
  }

  static convertToTemplate(parsed: ParsedDocument): any {
    return {
      id: `imported-${uuidv4()}`,
      name: parsed.name,
      description: 'Imported from document',
      category: 'custom',
      format: 'pdf',
      sections: parsed.sections.map(section => ({
        id: `section-${uuidv4()}`,
        ...section,
      })),
      variables: parsed.variables,
      metadata: {
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: 'import',
        version: 1,
        isPublic: false,
      },
    };
  }

  static createEmptyTemplate(name: string): any {
    return {
      id: `custom-${uuidv4()}`,
      name,
      description: 'Custom template',
      category: 'custom',
      format: 'pdf',
      sections: [],
      variables: [],
      metadata: {
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: 'user',
        version: 1,
        isPublic: false,
      },
    };
  }

  static async parseDocxFile(filePath: string, defaultName: string): Promise<ParsedDocument> {
    const JSZip = require('jszip');
    const dataBuffer = await fs.readFile(filePath);
    
    const zip = await JSZip.loadAsync(dataBuffer);
    const documentXml = await zip.file('word/document.xml')?.async('string');
    
    if (!documentXml) {
      throw new Error('Invalid DOCX file: document.xml not found');
    }
    
    const textContent = this.extractTextFromXml(documentXml);
    
    return { ...this.parseTextContent(textContent, defaultName), sourceFilePath: filePath };
  }

  private static extractTextFromXml(xml: string): string {
    const textMatches = xml.match(/<w:t[^>]*>([^<]*)<\/w:t>/g);
    if (!textMatches) return '';
    
    const text = textMatches
      .map(match => match.replace(/<w:t[^>]*>([^<]*)<\/w:t>/, '$1'))
      .join('\n');
    
    return text;
  }

  static async parsePdfFile(filePath: string, defaultName: string): Promise<ParsedDocument> {
    const pdfjsLib = require('pdfjs-dist');
    const dataBuffer = await fs.readFile(filePath);
    
    const loadingTask = pdfjsLib.getDocument({ data: dataBuffer });
    const pdf = await loadingTask.promise;
    
    let fullText = '';
    
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map((item: any) => item.str).join(' ');
      fullText += pageText + '\n';
    }
    
    return this.parseTextContent(fullText, defaultName);
  }
}
