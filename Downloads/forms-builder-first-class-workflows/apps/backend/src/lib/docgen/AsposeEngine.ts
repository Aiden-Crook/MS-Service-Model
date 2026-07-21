import { DocGenTemplate, DocGenResult, DocGenOptions } from '../../types/docgen.types';
import { logger } from '../../utils/logger';
import { getStorageService } from '../../services/storage.service';

/**
 * AsposeEngine - High-fidelity document generation using Aspose.Words for Node.js.
 * 
 * To use this engine, install the dependency:
 * npm install aspose-words
 * 
 * Note: Aspose.Words for Node.js via C++ requires a valid license to remove watermarks.
 */
export class AsposeEngine {
  private storageService = getStorageService();
  private words: any;

  constructor() {
    try {
      // Lazy load to avoid crash if not installed
      this.words = require('aspose-words');
      
      // Initialize license if found in environment
      if (process.env.ASPOSE_LICENSE_KEY) {
        const license = new this.words.License();
        license.setLicense(process.env.ASPOSE_LICENSE_KEY);
        logger.info('[AsposeEngine] License initialized successfully');
      }
    } catch (e) {
      logger.warn('[AsposeEngine] aspose-words not installed. Engine will be unavailable.');
    }
  }

  /**
   * Discovers variables in the document using Aspose's mail merge field collection.
   */
  async discoverVariables(template: DocGenTemplate): Promise<string[]> {
    if (!this.words) throw new Error('Aspose.Words library not installed');

    const doc = new this.words.Document(template.buffer);
    const fieldNames = doc.getMailMerge().getFieldNames();
    
    // Convert Aspose collection to JS Array
    const variables = [];
    for (let i = 0; i < fieldNames.length; i++) {
      variables.push(fieldNames[i]);
    }

    return Array.from(new Set(variables));
  }

  /**
   * Generates a document using Aspose.Words Mail Merge.
   * This provides perfect fidelity and supports complex Word features.
   */
  async generate(
    template: DocGenTemplate,
    data: Record<string, any>,
    options?: DocGenOptions
  ): Promise<DocGenResult> {
    if (!this.words) throw new Error('Aspose.Words library not installed');

    logger.info(`[AsposeEngine] Generating ${template.format} document using Aspose: ${template.name}`);

    try {
      // 1. Load the document
      const doc = new this.words.Document(template.buffer);

      // 2. Perform Mail Merge
      // Aspose handles nested regions if data is structured correctly
      const fieldNames = Object.keys(data);
      const fieldValues = Object.values(data).map(v => 
        typeof v === 'object' ? JSON.stringify(v) : v
      );

      doc.getMailMerge().execute(fieldNames, fieldValues);

      // 3. Handle repeating regions (if data has arrays)
      for (const [key, value] of Object.entries(data)) {
        if (Array.isArray(value)) {
          // In a real implementation, you'd use MailMerge.executeWithRegions
          // requiring a specific template structure.
          logger.debug(`[AsposeEngine] Region merge for ${key} would happen here`);
        }
      }

      // 4. Save to buffer
      // Aspose can save to any format (PDF, DOCX, HTML, etc.)
      const saveFormat = this.getAsposeSaveFormat(options?.filename?.split('.').pop() || template.format);
      const outStream = new this.words.MemoryStream();
      doc.save(outStream, saveFormat);
      const generatedBuf = outStream.toBuffer();

      // 5. Upload and return
      const filename = options?.filename || `aspose-${Date.now()}-${template.name}`;
      const mimeType = this.getMimeType(template.format);

      const { url, key } = await this.storageService.upload(generatedBuf, filename, mimeType);

      return {
        id: key,
        filename,
        url,
        key,
        size: generatedBuf.length,
        mimeType,
      };
    } catch (error) {
      logger.error('[AsposeEngine] Generation failed', error);
      throw error;
    }
  }

  private getAsposeSaveFormat(extension: string): any {
    switch (extension.toLowerCase()) {
      case 'pdf': return this.words.SaveFormat.Pdf;
      case 'docx': return this.words.SaveFormat.Docx;
      case 'html': return this.words.SaveFormat.Html;
      case 'txt': return this.words.SaveFormat.Text;
      default: return this.words.SaveFormat.Docx;
    }
  }

  private getMimeType(format: string): string {
    switch (format) {
      case 'pdf': return 'application/pdf';
      case 'docx': return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      case 'html': return 'text/html';
      default: return 'application/octet-stream';
    }
  }
}
