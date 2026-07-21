import PizZip from 'pizzip';
import * as zlib from 'zlib';
import { DocGenTemplate, DocGenResult, DocGenOptions } from '../../types/docgen.types';
import { logger } from '../../utils/logger';
import { getStorageService } from '../../services/storage.service';
import { ChartEngine } from './ChartEngine';
import ChartImageGenerator from './ChartImageGenerator';

/**
 * Custom DOCX Engine for kernel-level document generation.
 * Handles variable replacement in OpenXML (.docx) files without high-level libraries.
 */
export class DocxEngine {
  private storageService = getStorageService();
  private static crcTable: Uint32Array | null = null;

  /**
   * Discovers variables in the DOCX template.
   */
  async discoverVariables(template: DocGenTemplate): Promise<string[]> {
    const zip = new PizZip(template.buffer);
    const variables = new Set<string>();

    const checkContent = (content: string) => {
      // Find {{var}} and «var» (Microsoft Word field codes)
      const varMatches = content.matchAll(/(?:\{\{\s*([\w.]+)\s*\}\}|«([\w.]+)»)/g);
      for (const match of varMatches) {
        variables.add(match[1] || match[2]);
      }

      // Find {#loop} and {/loop}
      const loopMatches = content.matchAll(/\{#([\w.]+)\}/g);
      for (const match of loopMatches) {
        variables.add(match[1]);
      }

      // Find TABLE START and TABLE END placeholders in both syntaxes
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

      // Find chart placeholders: {{chart:chartName}} or «chart:chartName»
      const chartMatches = content.matchAll(/(?:\{\{\s*chart:([\w.]+)\s*\}\}|«chart:([\w.]+)»)/gi);
      for (const match of chartMatches) {
        variables.add(match[1] || match[2]);
      }
    };

    const files = Object.keys(zip.files);
    for (const file of files) {
      if (file.endsWith('.xml')) {
        const content = zip.file(file)?.asText();
        if (content) checkContent(content);
      }
    }

    return Array.from(variables);
  }

  /**
   * Generates a DOCX file by replacing variables in a template.
   */
  async generate(
    template: DocGenTemplate,
    data: Record<string, any>,
    options?: DocGenOptions
  ): Promise<DocGenResult> {
    logger.info(`[DocxEngine] Generating document: ${template.name}`);

    try {
      const zip = new PizZip(template.buffer);
      
      // OpenXML main content is in word/document.xml
      const documentXmlPath = 'word/document.xml';
      const rawContent = zip.file(documentXmlPath)?.asText();

      if (!rawContent) {
        throw new Error('Invalid DOCX: word/document.xml not found');
      }

      // Normalize XML to handle tags split across multiple text nodes
      let content = this.normalizeXml(rawContent);
      
      // Ensure required namespaces for drawings are present
      content = this.ensureNamespaces(content);
      
      content = this.replaceVariables(content, data);
      content = this.replaceImages(zip, content, data);
      content = await this.replaceCharts(zip, content, data);
      content = this.replaceTables(content, data);

      // Update the content in the ZIP
      zip.file(documentXmlPath, content);
      
      // Update relationships file
      // NOTE: replaceImages updates relsContent but we must write it back manually here
      // because replaceImages cannot write to zip.file directly if we passed 'zip' but maybe
      // we need to be explicit about writing the rels file if it was modified.
      // Actually, replaceImages DOES modify zip.file for images, but relsContent is a string.
      // We must check if replaceImages actually updated the rels file in the zip?
      // No, replaceImages only reads it into a string variable 'relsContent' and updates the variable.
      // It does NOT write 'relsContent' back to zip.file('word/_rels/document.xml.rels').
      // Wait, let's look at replaceImages implementation. It doesn't write relsContent back.
      // We need to return relsContent from replaceImages or pass a callback or handle it differently.
      // Let's refactor replaceImages to return the updated relsContent or write it directly.
      
      // For now, let's modify replaceImages to write the rels file before returning.
      
      // Also check for headers/footers
      const files = Object.keys(zip.files);
      for (const file of files) {
        if (file.startsWith('word/header') || file.startsWith('word/footer')) {
          let hfContent = zip.file(file)?.asText();
          if (hfContent) {
            hfContent = this.replaceVariables(hfContent, data);
            zip.file(file, hfContent);
          }
        }
      }

      const generatedBuf = zip.generate({
        type: 'nodebuffer',
        compression: 'DEFLATE',
      });

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const filename = options?.filename 
        ? options.filename.replace(/\.docx$/, `-${timestamp}.docx`)
        : `generated-${timestamp}-${template.name}`;
      
      const mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

      const { url, key } = await this.storageService.upload(generatedBuf, filename, mimeType);

      return {
        id: key, // Using key as ID for now
        filename,
        url,
        key,
        size: generatedBuf.length,
        mimeType,
      };
    } catch (error) {
      logger.error('[DocxEngine] Failed to generate DOCX', error);
      throw error;
    }
  }

  /**
   * Replaces variables and handles repeating sections in XML content.
   */
  private replaceVariables(content: string, data: Record<string, any>): string {
    let processedContent = content;

    // 2. Handle Repeating Sections: {#items} ... {/items}
    processedContent = processedContent.replace(/\{#([\w.]+)\}([\s\S]*?)\{\/\1\}/g, (match, p1, p2) => {
      const list = this.getNestedValue(data, p1);
      if (Array.isArray(list)) {
        return list.map(item => {
          // For each item in the list, we replace variables within the loop content.
          // We merge the item data with the global data for nested lookups.
          const loopData = typeof item === 'object' ? { ...data, ...item } : { ...data, self: item };
          return this.replaceVariables(p2, loopData);
        }).join('');
      }
      return ''; // If not an array, remove the section
    });

    // 3. Handle Simple Variable Replacement: {{variable}} (but skip chart placeholders {{chart:...}})
    processedContent = processedContent.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (match, p1) => {
      // Skip chart placeholders - they are handled by replaceCharts
      if (p1.startsWith('chart:')) {
        return match; // Return the original placeholder unchanged
      }
      const value = this.getNestedValue(data, p1);
      return value !== undefined && value !== null ? this.escapeXml(String(value)) : '';
    });

    // 4. Handle «variable» format
    processedContent = processedContent.replace(/«\s*([\w.]+)\s*»/g, (match, p1) => {
      const value = this.getNestedValue(data, p1);
      return value !== undefined && value !== null ? this.escapeXml(String(value)) : '';
    });

    // 5. Handle <<variable>> format
    processedContent = processedContent.replace(/<<\s*([\w.]+)\s*>>/g, (match, p1) => {
      const value = this.getNestedValue(data, p1);
      return value !== undefined && value !== null ? this.escapeXml(String(value)) : '';
    });

    return processedContent;
  }

  /**
   * Ensures the root <w:document> tag has all necessary namespaces for DrawingML.
   */
  private ensureNamespaces(content: string): string {
    const namespaces = [
      'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"',
      'xmlns:wp="http://schemas.openxmlformats.org/wordprocessingml/2006/wordprocessingDrawing"',
      'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"',
      'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"',
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"',
      'xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"',
      'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"',
      'xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"',
      'xmlns:wp14="http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing"',
      'xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"',
      'xmlns:wpg="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup"',
      'xmlns:wpc="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas"',
      'xmlns:a14="http://schemas.microsoft.com/office/drawing/2010/main"',
      'xmlns:o="urn:schemas-microsoft-com:office:office"',
      'xmlns:v="urn:schemas-microsoft-com:vml"',
      'xmlns:wne="http://schemas.microsoft.com/office/word/2006/wordml"',
    ];

    let updatedContent = content;
    // Check if it's a full XML document or just a fragment
    if (!updatedContent.includes('<w:document')) {
      return updatedContent;
    }

    namespaces.forEach(ns => {
      const nsPrefix = ns.split('=')[0] + '=';
      if (!updatedContent.includes(nsPrefix)) {
        updatedContent = updatedContent.replace('<w:document', `<w:document ${ns}`);
      }
    });

    if (!updatedContent.includes('mc:Ignorable=')) {
      updatedContent = updatedContent.replace(
        '<w:document',
        '<w:document mc:Ignorable="w14 wp14 wps wpg wpc a14"'
      );
    }

    // Ensure it has the XML declaration at the very top
    if (!updatedContent.startsWith('<?xml')) {
      updatedContent = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + updatedContent;
    }

    return updatedContent;
  }

  /**
   * Replaces image placeholders like {{%imageKey}} with actual drawing XML.
   */
  private replaceImages(zip: PizZip, content: string, data: Record<string, any>): string {
    let imgCounter = 1;
    const relsPath = 'word/_rels/document.xml.rels';
    let relsContent = zip.file(relsPath)?.asText() || '';

    // If rels doesn't exist, we create a basic one
    if (!relsContent) {
      relsContent = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
    }

    const existingRids = Array.from(relsContent.matchAll(/Id="rId(\d+)"/g))
      .map((m) => Number(m[1]))
      .filter((n) => Number.isFinite(n));
    let nextRid = existingRids.length ? Math.max(...existingRids) + 1 : 1;

    const buildDrawingXml = (imageKey: string): string => {
      const imageData = this.getNestedValue(data, imageKey);
      if (!imageData) return '';

      const rId = `rId${nextRid}`;
      nextRid += 1;
      let buffer =
        typeof imageData === 'string'
          ? Buffer.from(imageData, 'base64')
          : Buffer.isBuffer(imageData)
            ? imageData
            : Buffer.from(imageData.data, 'base64');

      console.log(`[DocxEngine] Processing image ${imgCounter}, size: ${buffer.length} bytes`);

      // Detect extension from buffer
      let extension = 'png';
      let imgWidth = 0;
      let imgHeight = 0;

      if (buffer[0] === 0xFF && buffer[1] === 0xD8) {
        extension = 'jpeg';
        try {
          // Simple JPEG dimension parser
          let i = 2;
          while (i < buffer.length) {
            while (buffer[i] !== 0xFF) i++; // Find next marker
            while (buffer[i] === 0xFF) i++; // Skip padding FF
            
            const marker = buffer[i];
            i++;
            
            const len = buffer.readUInt16BE(i);
            
            // SOF0 (baseline) to SOF15 (except DHT, JPG, DAC)
            // Common SOF markers: C0, C1, C2, ...
            if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
              imgHeight = buffer.readUInt16BE(i + 3);
              imgWidth = buffer.readUInt16BE(i + 5);
              break;
            }
            
            i += len;
          }
        } catch (e) {
          console.warn('[DocxEngine] Failed to parse JPEG dimensions', e);
        }
      }
      else if (buffer[0] === 0x89 && buffer[1] === 0x50) {
        extension = 'png';
        try {
          // PNG IHDR is at offset 8 + 4 (length) + 4 (type) = 16
          // But IHDR must be the first chunk.
          // Signature: 8 bytes.
          // Chunk Length: 4 bytes.
          // Chunk Type: 4 bytes ("IHDR").
          // Width: 4 bytes.
          // Height: 4 bytes.
          imgWidth = buffer.readUInt32BE(16);
          imgHeight = buffer.readUInt32BE(20);
        } catch (e) {
          console.warn('[DocxEngine] Failed to parse PNG dimensions', e);
        }

        if (buffer.length >= 29) {
          const colorType = buffer[25];
          const bitDepth = buffer[24];
          if (bitDepth === 8 && colorType === 3) {
            const normalized = this.normalizeIndexedPngToRgbaPng(buffer);
            if (normalized) {
              buffer = normalized;
            }
          }
        }
      }
      
      // Default fallback if parsing failed or 0
      if (!imgWidth) imgWidth = 200;
      if (!imgHeight) imgHeight = 200;

      console.log(`[DocxEngine] Image ${imgCounter}: ${extension}, ${imgWidth}x${imgHeight}`);

      const mediaPath = `word/media/image${imgCounter}.${extension}`;
      
      // 1. Add image to ZIP
      zip.file(mediaPath, buffer);

      // Memory cleanup: Clear the buffer if we created it from base64
      // to help garbage collection, especially for large images
      if (typeof imageData === 'string' || (imageData && imageData.data)) {
        // @ts-ignore
        buffer = null;
      }

      // 2. Add relationship
      const newRel = `  <Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image${imgCounter}.${extension}"/>`;
      relsContent = relsContent.replace('</Relationships>', `${newRel}\n</Relationships>`);
      
      // CRITICAL: Update the relationships file in the ZIP immediately
      // so that subsequent drawing XML references will be valid
      zip.file(relsPath, relsContent);

      // 3. Return Drawing XML (Simplified Drawing ML)
      // Calculate dimensions in EMUs (1 pixel = 9525 EMUs)
      // Constrain to max width of approx 6 inches (6 * 914400 = 5486400 EMUs)
      const MAX_WIDTH_EMU = 5486400;
      const EMU_PER_POINT = 12700;
      let widthEmu = imgWidth * 9525;
      let heightEmu = imgHeight * 9525;

      if (widthEmu > MAX_WIDTH_EMU) {
        const ratio = MAX_WIDTH_EMU / widthEmu;
        widthEmu = MAX_WIDTH_EMU;
        heightEmu = Math.round(heightEmu * ratio);
      }
      
      const uniqueId = 1000 + imgCounter; // Start from 1000 to avoid conflicts with docPr

      const widthPt = (widthEmu / EMU_PER_POINT).toFixed(2);
      const heightPt = (heightEmu / EMU_PER_POINT).toFixed(2);
      
      // Use simplified VML format for better compatibility with macOS Pages and Google Docs
      const drawingXml = `
        <w:r>
          <w:pict>
            <v:shapetype id="_x0000_t75" coordsize="21600,21600" o:spt="75" o:preferrelative="t" path="m@4@5l@4@11@9@11@9@5xe" filled="f" stroked="f">
              <v:stroke joinstyle="miter"/>
              <v:path o:extrusionok="f" gradientshapeok="t" o:connecttype="rect"/>
            </v:shapetype>
            <v:shape id="_x0000_i${uniqueId}" type="#_x0000_t75" style="width:${widthPt}pt;height:${heightPt}pt">
              <v:imagedata xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="${rId}" o:title=""/>
            </v:shape>
          </w:pict>
        </w:r>
      `.trim();

      imgCounter++;
      return drawingXml;
    };

    let processedContent = content;

    processedContent = processedContent.replace(
      /<w:r\b[^>]*>(?:(?!<\/w:r>)[\s\S])*?\{\{\s*%([\w.]+)\s*\}\}(?:(?!<\/w:r>)[\s\S])*?<\/w:r>/g,
      (_runXml, p1) => buildDrawingXml(p1)
    );

    processedContent = processedContent.replace(
      /<w:p\b([^>]*)>(?:(?!<w:p\b)[\s\S])*?\{\{\s*%([\w.]+)\s*\}\}(?:(?!<w:p\b)[\s\S])*?<\/w:p>/g,
      (_pXml, pAttrs, p1) => `<w:p${pAttrs}>${buildDrawingXml(p1)}</w:p>`
    );

    processedContent = processedContent.replace(/\{\{\s*%([\w.]+)\s*\}\}/g, '');

    zip.file(relsPath, relsContent);

    // 4. Update [Content_Types].xml - CRITICAL for Word to accept images
    const contentTypesPath = '[Content_Types].xml';
    let contentTypes = zip.file(contentTypesPath)?.asText() || '';
    if (contentTypes && !contentTypes.includes('Extension="png"')) {
      const pngType = '  <Default Extension="png" ContentType="image/png"/>';
      contentTypes = contentTypes.replace('</Types>', `${pngType}\n</Types>`);
    }
    if (contentTypes && !contentTypes.includes('Extension="jpeg"')) {
      const jpegType = '  <Default Extension="jpeg" ContentType="image/jpeg"/>';
      contentTypes = contentTypes.replace('</Types>', `${jpegType}\n</Types>`);
    }
    if (contentTypes && !contentTypes.includes('Extension="jpg"')) {
      const jpgType = '  <Default Extension="jpg" ContentType="image/jpeg"/>';
      contentTypes = contentTypes.replace('</Types>', `${jpgType}\n</Types>`);
    }
    if (contentTypes) {
      zip.file(contentTypesPath, contentTypes);
    }

    return processedContent;
  }

  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((acc, part) => acc && acc[part], obj);
  }

  private normalizeIndexedPngToRgbaPng(input: Buffer): Buffer | null {
    if (input.length < 33) return null;
    const signature = input.subarray(0, 8);
    const expectedSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    if (!signature.equals(expectedSignature)) return null;

    let width = 0;
    let height = 0;
    let bitDepth = 0;
    let colorType = 0;
    let compression = 0;
    let filter = 0;
    let interlace = 0;

    let plte: Buffer | null = null;
    let trns: Buffer | null = null;
    const idatParts: Buffer[] = [];

    let pos = 8;
    while (pos + 12 <= input.length) {
      const length = input.readUInt32BE(pos);
      const type = input.toString('ascii', pos + 4, pos + 8);
      const dataStart = pos + 8;
      const dataEnd = dataStart + length;
      if (dataEnd + 4 > input.length) return null;
      const data = input.subarray(dataStart, dataEnd);

      if (type === 'IHDR') {
        if (length !== 13) return null;
        width = data.readUInt32BE(0);
        height = data.readUInt32BE(4);
        bitDepth = data[8];
        colorType = data[9];
        compression = data[10];
        filter = data[11];
        interlace = data[12];
      } else if (type === 'PLTE') {
        plte = Buffer.from(data);
      } else if (type === 'tRNS') {
        trns = Buffer.from(data);
      } else if (type === 'IDAT') {
        idatParts.push(Buffer.from(data));
      } else if (type === 'IEND') {
        break;
      }

      pos = dataEnd + 4;
    }

    if (!width || !height) return null;
    if (bitDepth !== 8 || colorType !== 3) return null;
    if (compression !== 0 || filter !== 0 || interlace !== 0) return null;
    if (!plte || plte.length % 3 !== 0) return null;
    if (idatParts.length === 0) return null;

    let inflated: Buffer;
    try {
      inflated = zlib.inflateSync(Buffer.concat(idatParts));
    } catch {
      return null;
    }

    const bytesPerPixel = 1;
    const stride = width * bytesPerPixel;
    const expectedSize = (stride + 1) * height;
    if (inflated.length < expectedSize) return null;

    const paletteEntries = plte.length / 3;
    const alpha = Buffer.alloc(paletteEntries, 255);
    if (trns) {
      for (let i = 0; i < Math.min(trns.length, paletteEntries); i++) {
        alpha[i] = trns[i];
      }
    }

    const rgba = Buffer.alloc(width * height * 4);
    const prev = Buffer.alloc(stride);
    const cur = Buffer.alloc(stride);

    const paeth = (a: number, b: number, c: number): number => {
      const p = a + b - c;
      const pa = Math.abs(p - a);
      const pb = Math.abs(p - b);
      const pc = Math.abs(p - c);
      if (pa <= pb && pa <= pc) return a;
      if (pb <= pc) return b;
      return c;
    };

    let inPos = 0;
    for (let y = 0; y < height; y++) {
      const filterType = inflated[inPos];
      inPos += 1;
      inflated.copy(cur, 0, inPos, inPos + stride);
      inPos += stride;

      if (filterType === 1) {
        for (let i = 0; i < stride; i++) {
          const left = i >= bytesPerPixel ? cur[i - bytesPerPixel] : 0;
          cur[i] = (cur[i] + left) & 0xff;
        }
      } else if (filterType === 2) {
        for (let i = 0; i < stride; i++) {
          cur[i] = (cur[i] + prev[i]) & 0xff;
        }
      } else if (filterType === 3) {
        for (let i = 0; i < stride; i++) {
          const left = i >= bytesPerPixel ? cur[i - bytesPerPixel] : 0;
          const up = prev[i];
          cur[i] = (cur[i] + Math.floor((left + up) / 2)) & 0xff;
        }
      } else if (filterType === 4) {
        for (let i = 0; i < stride; i++) {
          const left = i >= bytesPerPixel ? cur[i - bytesPerPixel] : 0;
          const up = prev[i];
          const upLeft = i >= bytesPerPixel ? prev[i - bytesPerPixel] : 0;
          cur[i] = (cur[i] + paeth(left, up, upLeft)) & 0xff;
        }
      } else if (filterType !== 0) {
        return null;
      }

      for (let x = 0; x < width; x++) {
        const idx = cur[x];
        if (idx >= paletteEntries) return null;
        const pOff = idx * 3;
        const outOff = (y * width + x) * 4;
        rgba[outOff] = plte[pOff];
        rgba[outOff + 1] = plte[pOff + 1];
        rgba[outOff + 2] = plte[pOff + 2];
        rgba[outOff + 3] = alpha[idx];
      }

      cur.copy(prev);
    }

    const raw = Buffer.alloc((width * 4 + 1) * height);
    let rawPos = 0;
    let rgbaPos = 0;
    for (let y = 0; y < height; y++) {
      raw[rawPos] = 0;
      rawPos += 1;
      rgba.copy(raw, rawPos, rgbaPos, rgbaPos + width * 4);
      rawPos += width * 4;
      rgbaPos += width * 4;
    }

    const compressed = zlib.deflateSync(raw);
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;

    const out = Buffer.concat([
      expectedSignature,
      this.pngChunk('IHDR', ihdr),
      this.pngChunk('IDAT', compressed),
      this.pngChunk('IEND', Buffer.alloc(0)),
    ]);

    return out;
  }

  private pngChunk(type: string, data: Buffer): Buffer {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcBuf = Buffer.alloc(4);
    const crc = this.crc32(Buffer.concat([typeBuf, data]));
    crcBuf.writeUInt32BE(crc, 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
  }

  private crc32(buf: Buffer): number {
    let table = DocxEngine.crcTable;
    if (!table) {
      const t = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) {
          c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        }
        t[n] = c >>> 0;
      }
      table = t;
      DocxEngine.crcTable = t;
    }

    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  /**
   * Normalizes OpenXML by merging adjacent text nodes that split tags like {{var}}.
   * Word often splits these due to spelling checks or formatting changes.
   */
  private normalizeXml(xml: string): string {
    // 1. Remove common Word-injected splitters
    let normalized = xml.replace(/<(w:proofErr|w:noProof|w:lang|w:lastRenderedPageBreak)[^>]*\/>/g, '');
    
    // 2. Deep normalization: merge split text nodes across runs if they look like variables
    // This is more aggressive than before to catch all variants of splits
    normalized = normalized.replace(/\{\s*(<\/w:t><\/w:r>[\s\S]*?<w:r[^>]*><w:t[^>]*>)\s*\{/g, '{{');
    normalized = normalized.replace(/\}\s*(<\/w:t><\/w:r>[\s\S]*?<w:r[^>]*><w:t[^>]*>)\s*\}/g, '}}');
    normalized = normalized.replace(/(#|\/|%)\s*(<\/w:t><\/w:r>[\s\S]*?<w:r[^>]*><w:t[^>]*>)\s*([\w.]+)/g, '$1$3');

    // 3. Merge adjacent <w:t> tags that were split
    for (let i = 0; i < 5; i++) {
      normalized = normalized.replace(/(<w:t[^>]*>)([^<]*)<\/w:t>\s*(<w:proofErr[^>]*\/>)?\s*<w:t[^>]*>([^<]*)<\/w:t>/g, '$1$2$4</w:t>');
    }

    return normalized;
  }

  /**
   * Replaces chart placeholders like {{chart:chartName}} or «chart:chartName» with chart images.
   */
  private async replaceCharts(zip: PizZip, content: string, data: Record<string, any>): Promise<string> {
    let chartCounter = 1;
    const relsPath = 'word/_rels/document.xml.rels';
    let relsContent = zip.file(relsPath)?.asText() || '';

    // If rels doesn't exist, we create a basic one
    if (!relsContent) {
      relsContent = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
    }

    const existingRids = Array.from(relsContent.matchAll(/Id="rId(\d+)"/g))
      .map((m) => Number(m[1]))
      .filter((n) => Number.isFinite(n));
    let nextRid = existingRids.length ? Math.max(...existingRids) + 1 : 1;

    const buildChartImageXml = async (chartKey: string): Promise<string> => {
      const chartData = this.getNestedValue(data, chartKey);
      if (!chartData || typeof chartData !== 'object') {
        return '';
      }

      try {
        const imageBuffer = await ChartImageGenerator.generateChartImage(chartData);
        const imageRid = `rId${nextRid++}`;
        const imageFilename = `chart${chartCounter}.png`;
        const mediaPath = `word/media/${imageFilename}`;

        zip.file(mediaPath, imageBuffer);

        const relationshipId = `rId${nextRid++}`;
        const relationshipXml = `<Relationship Id="${relationshipId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${imageFilename}"/>`;
        relsContent = relsContent.replace('</Relationships>', relationshipXml + '</Relationships>');

        chartCounter++;

        const chartType = (chartData as any).type || 'column';
        const isPieChart = chartType === 'pie';
        
        const width = isPieChart ? 4000000 : 5486400;
        const height = isPieChart ? 4000000 : 3200400;

        const drawingXml = `<w:drawing>
          <wp:inline distT="0" distB="0" distL="0" distR="0">
            <wp:extent cx="${width}" cy="${height}"/>
            <wp:effectExtent l="0" t="0" r="0" b="0"/>
            <wp:docPr id="${chartCounter}" name="Chart ${chartCounter}"/>
            <wp:cNvGraphicFramePr>
              <a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/>
            </wp:cNvGraphicFramePr>
            <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
              <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
                <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
                  <pic:nvPicPr>
                    <pic:cNvPr id="${chartCounter}" name="Chart ${chartCounter}"/>
                    <pic:cNvPicPr/>
                  </pic:nvPicPr>
                  <pic:blipFill>
                    <a:blip r:embed="${relationshipId}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/>
                    <a:stretch>
                      <a:fillRect/>
                    </a:stretch>
                  </pic:blipFill>
                  <pic:spPr>
                    <a:xfrm>
                      <a:off x="0" y="0"/>
                      <a:ext cx="${width}" cy="${height}"/>
                    </a:xfrm>
                    <a:prstGeom prst="rect">
                      <a:avLst/>
                    </a:prstGeom>
                  </pic:spPr>
                </pic:pic>
              </a:graphicData>
            </a:graphic>
          </wp:inline>
        </w:drawing>`;

        return drawingXml;
      } catch (error) {
        console.warn(`[DocxEngine] Failed to create chart image for key '${chartKey}':`, error);
        return '';
      }
    };

    let processedContent = content;

    const chartMatches = Array.from(
      processedContent.matchAll(/(?:\{\{\s*chart:([\w.]+)\s*\}\}|«chart:([\w.]+)»|<<chart:([\w.]+)>>)/g)
    );

    const chartReplacements: Array<{ index: number; key: string }> = [];
    for (const match of chartMatches) {
      chartReplacements.push({
        index: match.index,
        key: match[1] || match[2] || match[3]
      });
    }

    for (const replacement of chartReplacements.reverse()) {
      const chartImageXml = await buildChartImageXml(replacement.key);
      
      if (chartImageXml) {
        const paragraphStart = processedContent.lastIndexOf('<w:p', replacement.index);
        const paragraphEnd = processedContent.indexOf('</w:p>', replacement.index) + 6;
        
        if (paragraphStart !== -1 && paragraphEnd > paragraphStart) {
          const paragraphBefore = processedContent.substring(0, paragraphStart);
          const paragraphAfter = processedContent.substring(paragraphEnd);
          
          const newParagraph = `<w:p><w:r>${chartImageXml}</w:r></w:p>`;
          
          processedContent = paragraphBefore + newParagraph + paragraphAfter;
        }
      }
    }

    // Remove any remaining chart placeholders
    processedContent = processedContent.replace(/(?:\{\{\s*chart:([\w.]+)\s*\}\}|«chart:([\w.]+)»|<<chart:([\w.]+)>>)/g, '');

    // Update the relationships file one final time
    zip.file(relsPath, relsContent);

    // Update [Content_Types].xml for image support
    const contentTypesPath = '[Content_Types].xml';
    let contentTypes = zip.file(contentTypesPath)?.asText() || '';
    if (contentTypes) {
      if (!contentTypes.includes('png')) {
        contentTypes = contentTypes.replace(
          '</Default>',
          '<Default Extension="png" ContentType="image/png"/></Default>'
        );
      }
      zip.file(contentTypesPath, contentTypes);
    }

    return processedContent;
  }

  /**
   * Replaces table placeholders with actual table XML structures.
   * This runs after replaceVariables to avoid XML escaping issues.
   */
  private replaceTables(content: string, data: Record<string, any>): string {
    let processedContent = content;
    
    // Handle Table Sections: {{TABLE START tableName}} ... {{TABLE END tableName}}
    processedContent = processedContent.replace(/\{\{\s*TABLE START\s+([\w.]+)\s*\}\}([\s\S]*?)\{\{\s*TABLE END\s+\1\s*\}\}/g, (match, p1, p2) => {
      const list = this.getNestedValue(data, p1);
      if (Array.isArray(list)) {
        // Convert pipe-separated text table to Word XML table structure
        const tableContent = p2.trim();
        const lines = tableContent.split('\n').filter((line: string) => line.trim());
        
        if (lines.length >= 2) {
          // Header row (first line)
          const headers = lines[0].split('|').map((h: string) => h.trim());
         
          // Build Word table XML
          let tableXml = `
            <w:tbl>
              <w:tblPr>
                <w:tblStyle w:val="TableGrid"/>
                <w:tblW w:w="0" w:type="auto"/>
                <w:tblBorders>
                  <w:top w:val="single" w:sz="4" w:space="0" w:color="auto"/>
                  <w:left w:val="single" w:sz="4" w:space="0" w:color="auto"/>
                  <w:bottom w:val="single" w:sz="4" w:space="0" w:color="auto"/>
                  <w:right w:val="single" w:sz="4" w:space="0" w:color="auto"/>
                  <w:insideH w:val="single" w:sz="4" w:space="0" w:color="auto"/>
                  <w:insideV w:val="single" w:sz="4" w:space="0" w:color="auto"/>
                </w:tblBorders>
                <w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/>
              </w:tblPr>
              <w:tblGrid>
                ${headers.map(() => '<w:gridCol w:w="2000"/>').join('')}
              </w:tblGrid>
          `;
          
          // Header row
          tableXml += `
            <w:tr>
              ${headers.map((header: string) => `
                <w:tc>
                  <w:tcPr>
                    <w:tcW w:w="2000" w:type="dxa"/>
                    <w:shd w:val="clear" w:color="auto" w:fill="D3D3D3"/>
                  </w:tcPr>
                  <w:p>
                    <w:r>
                      <w:rPr><w:b/></w:rPr>
                      <w:t>${this.escapeXml(header)}</w:t>
                    </w:r>
                  </w:p>
                </w:tc>
              `).join('')}
            </w:tr>
          `;
          
          // Data rows
          const tableRows = list.map(item => {
            const rowData = typeof item === 'object' ? { ...data, ...item } : { ...data, self: item };
            
            // Process the data row template (second line) using the same variable replacement logic
            let dataRow = lines[1];
            dataRow = dataRow.replace(/\[\[\s*([\w.]+)\s*\]\]/g, (match: string, p1: string) => {
              const value = this.getNestedValue(rowData, p1);
              return value !== undefined && value !== null ? this.escapeXml(String(value)) : '';
            });
            
            const cells = dataRow.split('|').map((c: string) => c.trim());
            
            return `
              <w:tr>
                ${cells.map((cell: string) => `
                  <w:tc>
                    <w:tcPr>
                      <w:tcW w:w="2000" w:type="dxa"/>
                    </w:tcPr>
                    <w:p>
                      <w:r>
                        <w:t>${cell}</w:t>
                      </w:r>
                    </w:p>
                  </w:tc>
                `).join('')}
              </w:tr>
            `;
          }).join('');
          
          tableXml += tableRows;
          tableXml += '\n            </w:tbl>';
          
          // Return raw XML (not escaped) for table content
          return tableXml;
        }
      }
      return ''; // If not an array, remove the table section
    });
    
    return processedContent;
  }

  private escapeXml(unsafe: string): string {
    return unsafe.replace(/[<>&'"]/g, (c) => {
      switch (c) {
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '&': return '&amp;';
        case '\'': return '&apos;';
        case '"': return '&quot;';
        default: return c;
      }
    });
  }
}
