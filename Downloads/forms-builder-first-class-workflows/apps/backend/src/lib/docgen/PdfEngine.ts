import { DocGenTemplate, DocGenResult, DocGenOptions } from '../../types/docgen.types';
import { logger } from '../../utils/logger';
import { getStorageService } from '../../services/storage.service';
import ChartImageGenerator from './ChartImageGenerator';

interface PdfTable {
  columns: { header: string; width: number }[];
  rows: string[][];
  y: number;
  x?: number;
  headerBackground?: string;
  alternateRows?: boolean;
}

interface PdfChart {
  data: any;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface HeaderFooter {
  left?: string;
  center?: string;
  right?: string;
  showPageNumbers?: boolean;
  font?: {
    size?: number;
    color?: string;
  };
}

interface TextFormatting {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  color?: string;
  size?: number;
  fontFamily?: string;
  align?: 'left' | 'center' | 'right' | 'justify';
}

interface Watermark {
  text?: string;
  image?: string | Buffer;
  opacity?: number;
  position?: 'center' | 'diagonal';
}

interface PageBackground {
  color?: string;
  image?: string | Buffer;
}

export class PdfEngine {
  private storageService = getStorageService();

  async discoverVariables(_template: DocGenTemplate): Promise<string[]> {
    return ['invoiceNumber', 'date', 'customerName', 'items', 'total', 'currency', 'tables', 'charts'];
  }

  async generate(
    _template: DocGenTemplate | null,
    data: Record<string, any>,
    options?: DocGenOptions
  ): Promise<DocGenResult> {
    logger.info(`[PdfEngine] Generating PDF document`);

    try {
      const pdf = new SimplePdfWriter();
      
      const header = data.header as HeaderFooter | undefined;
      const footer = data.footer as HeaderFooter | undefined;
      const watermark = data.watermark as Watermark | undefined;
      const pageBackground = data.pageBackground as PageBackground | undefined;
      
      if (header || footer) {
        pdf.setHeaderFooter(header, footer);
      }
      
      if (watermark) {
        pdf.setWatermark(watermark);
      }
      
      if (pageBackground) {
        pdf.setPageBackground(pageBackground);
      }
      
      pdf.addPage();
      
      let y = 750;
      const margin = 50;
      const pageWidth = 612;
      const pageHeight = 792;
      
      if (data.title) {
        pdf.drawText(data.title, margin, y, 24, true);
        y -= 40;
      }
      
      if (data.subtitle) {
        pdf.drawText(data.subtitle, margin, y, 14);
        y -= 30;
      }
      
      if (data.date) {
        pdf.drawText(`Date: ${data.date}`, margin, y, 10);
        y -= 20;
      }
      
      if (data.customerName) {
        pdf.drawText(`Bill To: ${data.customerName}`, margin, y, 12, true);
        y -= 20;
      }
      
      if (data.address) {
        pdf.drawText(data.address, margin, y, 10);
        y -= 40;
      }
      
      if (data.tables && Array.isArray(data.tables)) {
        for (const table of data.tables) {
          const tableHeight = this.calculateTableHeight(table);
          
          if (y - tableHeight < 100) {
            pdf.addPage();
            y = 750;
          }
          
          pdf.drawTable({
            columns: table.columns,
            rows: table.rows,
            x: margin,
            y: y,
            headerBackground: table.headerBackground || '#E0E0E0',
            alternateRows: table.alternateRows ?? true
          });
          
          y -= tableHeight + 20;
        }
      }
      
      if (data.items && Array.isArray(data.items)) {
        const tableData = this.convertItemsToTable(data.items);
        const tableHeight = (tableData.rows.length + 1) * 25 + 20;
        
        if (y - tableHeight < 100) {
          pdf.addPage();
          y = 750;
        }
        
        pdf.drawTable({
          columns: [
            { header: 'Description', width: 250 },
            { header: 'Qty', width: 60 },
            { header: 'Price', width: 80 },
            { header: 'Total', width: 80 }
          ],
          rows: tableData.rows,
          x: margin,
          y: y,
          headerBackground: '#E0E0E0',
          alternateRows: true
        });
        
        y -= tableHeight + 30;
      }
      
      if (data.total !== undefined) {
        pdf.drawLine(margin, y, pageWidth - margin, y, 2);
        y -= 25;
        pdf.drawText('TOTAL:', pageWidth - margin - 100, y, 14, true);
        pdf.drawText(`${data.currency || '$'}${data.total}`, pageWidth - margin, y, 14, true);
        y -= 40;
      }
      
      if (data.charts && Array.isArray(data.charts)) {
        for (const chart of data.charts) {
          const chartHeight = chart.height + 50;
          
          if (y - chartHeight < 100) {
            pdf.addPage();
            y = 750;
          }
          
          if (chart.title) {
            pdf.drawText(chart.title, margin, y, 12, true);
            y -= 20;
          }
          
          await pdf.drawChart({
            data: chart.data,
            x: margin,
            y: y - chart.height,
            width: chart.width,
            height: chart.height
          });
          
          y -= chartHeight + 20;
        }
      }
      
      if (data.images && Array.isArray(data.images)) {
        for (const img of data.images) {
          const imgHeight = (img.height || 100) + 30;
          
          if (y - imgHeight < 100) {
            pdf.addPage();
            y = 750;
          }
          
          if (img.title) {
            pdf.drawText(img.title, margin, y, 10, true);
            y -= 15;
          }
          
          const imgData = typeof img.data === 'string' ? img.data : img.data.data;
          const imgX = img.x || margin;
          const imgY = y - (img.height || 100);
          
          pdf.drawImage(
            imgData,
            imgX,
            imgY,
            img.width || 200,
            img.height || 100
          );
          
          y -= imgHeight;
        }
      }
      
      if (data.logo) {
        const logoData = typeof data.logo === 'string' ? data.logo : data.logo.data;
        pdf.drawImage(logoData, 50, 740, data.logo.width || 100, data.logo.height || 50);
        y -= 30;
      }
      
      if (data.signature) {
        if (y < 150) {
          pdf.addPage();
          y = 750;
        }
        
        y -= 60;
        pdf.drawText('Authorized Signature:', margin, y, 10, true);
        y -= 50;
        
        const sigData = typeof data.signature === 'string' ? data.signature : data.signature.data;
        pdf.drawImage(sigData, margin, y, 150, 50);
      }
      
      if (data.conditionals && Array.isArray(data.conditionals)) {
        for (const conditional of data.conditionals) {
          if (conditional.text) {
            const textHeight = (conditional.lines || 1) * 20 + 20;
            
            if (y - textHeight < 100) {
              pdf.addPage();
              y = 750;
            }
            
            if (conditional.title) {
              pdf.drawText(conditional.title, margin, y, 12, true);
              y -= 20;
            }
            
            const formatting = conditional.formatting || {};
            pdf.drawText(
              conditional.text,
              margin,
              y,
              formatting.size || 10,
              formatting.bold || false,
              formatting.color || '#000000',
              formatting.italic || false,
              formatting.underline || false
            );
            y -= textHeight;
          } else if (conditional.table) {
            const tableHeight = this.calculateTableHeight(conditional.table);
            
            if (y - tableHeight < 100) {
              pdf.addPage();
              y = 750;
            }
            
            pdf.drawTable({
              columns: conditional.table.columns,
              rows: conditional.table.rows,
              x: margin,
              y: y,
              headerBackground: conditional.table.headerBackground || '#E0E0E0',
              alternateRows: conditional.table.alternateRows ?? true
            });
            
            y -= tableHeight + 20;
          }
        }
      }

      const generatedBuf = pdf.build();

      const filename = options?.filename || `generated-${Date.now()}.pdf`;
      const mimeType = 'application/pdf';

      let uploadResult;
      try {
        uploadResult = await this.storageService.upload(generatedBuf, filename, mimeType);
      } catch (uploadError) {
        logger.error('[PdfEngine] Failed to upload generated PDF', uploadError);
        // Fallback or rethrow depending on criticality? 
        // For now, rethrow but logged. 
        throw new Error(`Failed to upload PDF: ${(uploadError as Error).message}`);
      }
      
      const { url, key } = uploadResult;

      return {
        id: key,
        filename,
        url,
        key,
        size: generatedBuf.length,
        mimeType,
      };
    } catch (error) {
      logger.error('[PdfEngine] Failed to generate PDF', error);
      // Ensure error is propagated as an Error object, not just logged
      throw error instanceof Error ? error : new Error(String(error));
    }
  }
  
  private calculateTableHeight(table: PdfTable): number {
    const rowHeight = 25;
    return (table.rows.length + 1) * rowHeight + 20;
  }
  
  private convertItemsToTable(items: any[]): { rows: string[][] } {
    const rows: string[][] = [];
    
    items.forEach(item => {
      rows.push([
        item.description || 'Item',
        String(item.qty || 1),
        `${item.price || 0}`,
        `${(item.qty || 1) * (item.price || 0)}`
      ]);
    });
    
    return { rows };
  }
}

class SimplePdfWriter {
  private objects: string[] = [];
  private pages: Array<{ streamContent: string; pageNumber: number }> = [];
  private currentStream: string = '';
  private images: Array<{ id: string; data: Buffer; width: number; height: number }> = [];
  private header?: HeaderFooter;
  private footer?: HeaderFooter;
  private watermark?: Watermark;
  private pageBackground?: PageBackground;
  private currentPage: number = 1;

  constructor() {}

  setHeaderFooter(header?: HeaderFooter, footer?: HeaderFooter) {
    this.header = header;
    this.footer = footer;
  }

  setWatermark(watermark?: Watermark) {
    this.watermark = watermark;
  }

  setPageBackground(background?: PageBackground) {
    this.pageBackground = background;
  }

  private addObject(content: string): number {
    const id = this.objects.length + 1;
    this.objects.push(`${id} 0 obj\n${content}\nendobj\n`);
    return id;
  }

  addPage() {
    // If we have content in currentStream, save it to the current page before starting a new one
    if (this.currentPage > 1 || this.currentStream.length > 0) {
      if (this.pages.length > 0) {
        this.pages[this.pages.length - 1].streamContent = this.currentStream;
      }
    }

    this.currentStream = '';
    
    if (this.pageBackground) {
      this.addPageBackground();
    }
    
    if (this.watermark) {
      this.addWatermark();
    }
    
    if (this.header) {
      this.addHeaderContent();
    }
    
    if (this.footer) {
      this.addFooterContent();
    }
    
    this.pages.push({ streamContent: '', pageNumber: this.currentPage });
    this.currentPage++;
  }

  private addPageBackground() {
    if (!this.pageBackground) return;
    
    if (this.pageBackground.color) {
      this.drawRect(0, 0, 612, 792, this.pageBackground.color);
    }
  }

  private addWatermark() {
    if (!this.watermark) return;
    
    const opacity = this.watermark.opacity || 0.1;
    const color = `0.7 0.7 0.7 ${opacity} rg`;
    
    if (this.watermark.text) {
      const fontSize = 60;
      const text = this.watermark.text;
      
      if (this.watermark.position === 'diagonal') {
        this.currentStream += `${color}\nBT\n/F1 ${fontSize} Tf\n`;
        
        const centerX = 306;
        const centerY = 396;
        const angle = -45 * (Math.PI / 180);
        
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        
        this.currentStream += `${cos} ${sin} ${-sin} ${cos} ${centerX} ${centerY} cm\n`;
        this.currentStream += `0 0 Td\n(${text}) Tj\nET\n`;
      } else {
        const centerX = 306 - (text.length * fontSize * 0.3) / 2;
        const centerY = 396;
        
        this.drawText(text, centerX, centerY, fontSize, false, '#999999');
      }
    }
    
    if (this.watermark.image) {
      const imgData = typeof this.watermark.image === 'string' 
        ? Buffer.from(this.watermark.image, 'base64') 
        : this.watermark.image;
      
      const width = 200;
      const height = 200;
      
      const imgId = `Wm${this.images.length + 1}`;
      this.images.push({ id: imgId, data: imgData, width, height });
      
      const x = 306 - width / 2;
      const y = 396 - height / 2;
      
      this.currentStream += `q\n${opacity} Tr\n${width} 0 0 ${height} ${x} ${y} cm\n/${imgId} Do\nQ\n`;
    }
  }

  private addHeaderContent() {
    if (!this.header) return;
    
    const y = 770;
    
    if (this.header.left) {
      this.drawText(this.header.left, 50, y, 9, false, '#666666');
    }
    
    if (this.header.center) {
      this.drawText(this.header.center, 306, y, 9, false, '#666666');
    }
    
    if (this.header.right) {
      this.drawText(this.header.right, 562, y, 9, false, '#666666');
    }
    
    this.drawLine(50, 760, 562, 760, 1);
  }

  private addFooterContent() {
    if (!this.footer) return;
    
    const y = 30;
    
    if (this.footer.left) {
      this.drawText(this.footer.left, 50, y, 9, false, '#666666');
    }
    
    if (this.footer.center) {
      const text = this.footer.center.replace('{page}', String(this.currentPage));
      this.drawText(text, 306, y, 9, false, '#666666');
    }
    
    if (this.footer.right) {
      this.drawText(this.footer.right, 562, y, 9, false, '#666666');
    }
    
    this.drawLine(50, 40, 562, 40, 1);
  }

  drawText(text: string, x: number, y: number, size: number = 10, isBold: boolean = false, color: string = '#000000', isItalic: boolean = false, isUnderline: boolean = false) {
    const escapedText = text.replace(/[()]/g, '\\$&');
    let fontSelect = '/F1';
    
    if (isBold && isItalic) {
      fontSelect = '/F4';
    } else if (isBold) {
      fontSelect = '/F2';
    } else if (isItalic) {
      fontSelect = '/F3';
    }
    
    const colorRgb = this.hexToRgb(color);
    const colorCmd = colorRgb ? `${colorRgb.r / 255} ${colorRgb.g / 255} ${colorRgb.b / 255} rg` : '0 0 0 rg';
    
    const textWidth = this.estimateTextWidth(text, size);
    
    this.currentStream += `${colorCmd}\nBT\n${fontSelect} ${size} Tf\n${x} ${y} Td\n(${escapedText}) Tj\nET\n`;
    
    if (isUnderline) {
      const underlineY = y - size * 0.15;
      this.drawLine(x, underlineY, x + textWidth, underlineY, 0.5, color);
    }
  }
  
  private estimateTextWidth(text: string, size: number): number {
    const avgCharWidth = size * 0.5;
    return text.length * avgCharWidth;
  }
  
  drawRichText(text: string, x: number, y: number, formatting?: TextFormatting) {
    const size = formatting?.size || 10;
    const color = formatting?.color || '#000000';
    const isBold = formatting?.bold || false;
    const isItalic = formatting?.italic || false;
    const isUnderline = formatting?.underline || false;
    
    let adjustedX = x;
    
    if (formatting?.align === 'center') {
      adjustedX = 306 - this.estimateTextWidth(text, size) / 2;
    } else if (formatting?.align === 'right') {
      adjustedX = 562 - this.estimateTextWidth(text, size);
    }
    
    this.drawText(text, adjustedX, y, size, isBold, color, isItalic, isUnderline);
  }

  private hexToRgb(hex: string): { r: number; g: number; b: number } | null {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : null;
  }

  drawLine(x1: number, y1: number, x2: number, y2: number, width: number = 1, color: string = '#000000') {
    const colorRgb = this.hexToRgb(color);
    const colorCmd = colorRgb ? `${colorRgb.r / 255} ${colorRgb.g / 255} ${colorRgb.b / 255} RG` : '0 0 0 RG';
    
    this.currentStream += `${colorCmd}\n${width} w\n${x1} ${y1} m\n${x2} ${y2} l\nS\n`;
  }

  drawRect(x: number, y: number, width: number, height: number, fillColor?: string, strokeColor?: string, strokeWidth?: number) {
    if (fillColor) {
      const colorRgb = this.hexToRgb(fillColor);
      if (colorRgb) {
        this.currentStream += `${colorRgb.r / 255} ${colorRgb.g / 255} ${colorRgb.b / 255} rg\n`;
      }
    }
    
    if (strokeColor) {
      const colorRgb = this.hexToRgb(strokeColor);
      if (colorRgb) {
        this.currentStream += `${colorRgb.r / 255} ${colorRgb.g / 255} ${colorRgb.b / 255} RG\n`;
      }
    }
    
    this.currentStream += `${strokeWidth || 1} w\n${x} ${y} ${width} ${height} re\n`;
    
    if (fillColor) {
      this.currentStream += 'f\n';
    }
    if (strokeColor) {
      this.currentStream += 'S\n';
    }
  }

  drawTable(table: PdfTable) {
    const x = table.x || 50;
    const rowHeight = 25;
    const colGap = 5;
    let currentX = x;
    let currentY = table.y;
    
    const totalWidth = table.columns.reduce((sum, col) => sum + col.width, 0) + (table.columns.length - 1) * colGap;
    
    table.columns.forEach((col, colIndex) => {
      const cellX = currentX;
      
      this.drawRect(cellX, currentY - rowHeight, col.width, rowHeight, table.headerBackground, '#000000', 1);
      this.drawText(col.header, cellX + 5, currentY - rowHeight + 8, 10, true);
      
      currentX += col.width + colGap;
    });
    
    currentY -= rowHeight;
    
    table.rows.forEach((row, rowIndex) => {
      currentX = x;
      
      const bgColor = table.alternateRows && rowIndex % 2 === 1 ? '#F5F5F5' : undefined;
      
      if (bgColor) {
        this.drawRect(x, currentY - rowHeight, totalWidth, rowHeight, bgColor, '#F5F5F5', 0);
      }
      
      row.forEach((cell, colIndex) => {
        const cellX = currentX;
        const cellWidth = table.columns[colIndex].width;
        
        this.drawRect(cellX, currentY - rowHeight, cellWidth, rowHeight, undefined, '#CCCCCC', 0.5);
        
        const cellString = String(cell);
        const truncatedCell = cellString.length > 30 ? cellString.substring(0, 27) + '...' : cellString;
        this.drawText(truncatedCell, cellX + 5, currentY - rowHeight + 8, 9, false);
        
        currentX += cellWidth + colGap;
      });
      
      currentY -= rowHeight;
    });
    
    this.drawRect(x, table.y, totalWidth, (table.rows.length + 1) * rowHeight, undefined, '#000000', 1);
  }

  drawImage(imageData: Buffer | string, x: number, y: number, width: number, height: number) {
    const imgId = `Img${this.images.length + 1}`;
    const buffer = typeof imageData === 'string' ? Buffer.from(imageData, 'base64') : imageData;
    
    this.images.push({ id: imgId, data: buffer, width, height });
    
    this.currentStream += `q\n${width} 0 0 ${height} ${x} ${y} cm\n/${imgId} Do\nQ\n`;
  }

  async drawChart(chart: PdfChart) {
    try {
      const imageBuffer = await ChartImageGenerator.generateChartImage(chart.data);
      this.drawImage(imageBuffer, chart.x, chart.y, chart.width, chart.height);
    } catch (error) {
      this.drawText('Error rendering chart', chart.x, chart.y, 10, true);
      logger.error('[PdfEngine] Failed to render chart', error);
    }
  }

  build(): Buffer {
    const finalChunks: Buffer[] = [];
    let currentOffset = 0;
    const finalOffsets: number[] = [];

    const addFinalObject = (content: string | Buffer) => {
      const id = finalOffsets.length + 1;
      const header = Buffer.from(`${id} 0 obj\n`);
      const footer = Buffer.from(`\nendobj\n`);
      const contentBuf = Buffer.isBuffer(content) ? content : Buffer.from(content, 'binary');
      
      finalOffsets.push(currentOffset);
      const fullObj = Buffer.concat([header, contentBuf, footer]);
      finalChunks.push(fullObj);
      currentOffset += fullObj.length;
      return id;
    };

    const headerStr = '%PDF-1.7\n%âãÏÓ\n';
    finalChunks.push(Buffer.from(headerStr));
    currentOffset = headerStr.length;

    const font1Id = addFinalObject(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`);
    const font2Id = addFinalObject(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>`);
    const font3Id = addFinalObject(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique >>`);
    const font4Id = addFinalObject(`<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-BoldOblique >>`);
    
    const imageMap: Record<string, number> = {};
    this.images.forEach(img => {
      const imgDict = `<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.data.length} >>\nstream\n`;
      const imgObj = Buffer.concat([
        Buffer.from(imgDict),
        img.data,
        Buffer.from('\nendstream')
      ]);
      imageMap[img.id] = addFinalObject(imgObj);
      
      // Memory cleanup: nullify individual image data after it's added to chunks
      // @ts-ignore
      img.data = null;
    });

    // Finalize the last page's stream if it hasn't been saved yet
    if (this.pages.length > 0 && this.currentStream.length > 0) {
      this.pages[this.pages.length - 1].streamContent = this.currentStream;
    }

    const streamIds = this.pages.map((page) => {
        const streamContent = Buffer.from(page.streamContent, 'utf-8');
        const streamHeader = `<< /Length ${streamContent.length} >>\nstream\n`;
        const streamObj = Buffer.concat([
          Buffer.from(streamHeader),
          streamContent,
          Buffer.from('\nendstream')
        ]);
        return addFinalObject(streamObj);
    });

    let xObjectResources = '<< ';
    Object.entries(imageMap).forEach(([id, objId]) => {
      xObjectResources += `/${id} ${objId} 0 R `;
    });
    xObjectResources += '>>';

    const pagesRootId = finalOffsets.length + 1;
    const pageObjIds = streamIds.map((sid, index) => {
        return addFinalObject(`<< /Type /Page /Parent ${pagesRootId + streamIds.length} 0 R /MediaBox [0 0 612 792] /Contents ${sid} 0 R /Resources << /Font << /F1 ${font1Id} 0 R /F2 ${font2Id} 0 R /F3 ${font3Id} 0 R /F4 ${font4Id} 0 R >> /XObject ${xObjectResources} >> >>`);
    });

    const finalPagesRootId = addFinalObject(`<< /Type /Pages /Kids [${pageObjIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>`);

    const finalCatalogId = addFinalObject(`<< /Type /Catalog /Pages ${finalPagesRootId} 0 R >>`);

    const xrefOffset = currentOffset;
    let xref = `xref\n0 ${finalOffsets.length + 1}\n0000000000 65535 f \n`;
    finalOffsets.forEach(off => {
      xref += off.toString().padStart(10, '0') + ' 00000 n \n';
    });
    finalChunks.push(Buffer.from(xref));

    const trailer = `trailer\n<< /Size ${finalOffsets.length + 1} /Root ${finalCatalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
    finalChunks.push(Buffer.from(trailer));

    const finalBuf = Buffer.concat(finalChunks);
    
    // Memory cleanup: Clear internal arrays to help GC
    this.objects = [];
    this.pages = [];
    this.images = [];
    this.currentStream = '';
    
    return finalBuf;
  }
}
