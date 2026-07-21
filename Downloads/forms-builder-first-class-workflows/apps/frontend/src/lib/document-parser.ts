
interface TesseractWord {
  text: string;
  bbox: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  };
  confidence: number;
}

interface TesseractResult {
  text: string;
  words?: TesseractWord[];
}

interface PdfMetadata {
  numPages: number;
}

interface TextItemLike {
  str: string;
  transform: number[];
  width: number;
}

function isTextItem(item: unknown): item is TextItemLike {
  return typeof item === 'object' && item !== null && 'str' in item;
}

// Dynamic imports to reduce initial bundle size
// Tesseract.js ~5MB and Mammoth ~100KB are loaded only when needed

export interface DocumentElement {
  text: string;
  bbox: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    width: number;
    height: number;
  };
  confidence?: number;
  page?: number; // 1-based page number
}

export interface PageImage {
  image: string; // Data URL
  width: number;
  height: number;
  pageNumber: number;
}

export interface ParsedDocument {
  text: string;
  elements?: DocumentElement[];
  fileType: 'docx' | 'pdf' | 'text' | 'image' | 'other';
  metadata?: PdfMetadata;
  pages?: PageImage[];
}

async function performOCR(buffer: ArrayBuffer): Promise<{ text: string; elements: DocumentElement[] }> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');
  const blob = new Blob([buffer]);
  const ret = await worker.recognize(blob);

  const tesseractData = ret.data as TesseractResult;
  const words = tesseractData.words || [];

  const elements: DocumentElement[] = words.map((word: TesseractWord) => ({
    text: word.text,
    bbox: {
      x0: word.bbox.x0,
      y0: word.bbox.y0,
      x1: word.bbox.x1,
      y1: word.bbox.y1,
      width: word.bbox.x1 - word.bbox.x0,
      height: word.bbox.y1 - word.bbox.y0
    },
    confidence: word.confidence,
    page: 1
  }));

  await worker.terminate();
  return { text: ret.data.text, elements };
}

export async function parseDocument(file: File, options: { forceOcr?: boolean } = {}): Promise<ParsedDocument> {
  const isDocx = file.name.toLowerCase().endsWith('.docx');
  const isPdf = file.name.toLowerCase().endsWith('.pdf');
  const isImage = /\.(png|jpg|jpeg|bmp|webp)$/i.test(file.name);
  const isTextBased = /\.(json|xml|txt|md|html)$/i.test(file.name);

  if (!isDocx && !isPdf && !isTextBased && !isImage) {
    throw new Error('Unsupported file type. Please upload .docx, .pdf, image, or text file.');
  }

  const arrayBuffer = await file.arrayBuffer();
  let text = '';
  let elements: DocumentElement[] = [];
  let pages: PageImage[] = [];

  if (isDocx) {
    // Dynamic import for Mammoth to reduce initial bundle size
    const mammoth = await import('mammoth');
    const result = await mammoth.extractRawText({ arrayBuffer });
    text = result.value;
    return { text, fileType: 'docx' };
  } else if (isImage) {
    const result = await performOCR(arrayBuffer);
    // Create a page image for the single image file
    const blob = new Blob([arrayBuffer]);
    const imageUrl = URL.createObjectURL(blob);
    
    // Get dimensions
    const img = new Image();
    const dims = await new Promise<{width: number, height: number}>((resolve) => {
      img.onload = () => resolve({ width: img.width, height: img.height });
      img.src = imageUrl;
    });

    pages.push({
      image: imageUrl,
      width: dims.width,
      height: dims.height,
      pageNumber: 1
    });

    return { text: result.text, elements: result.elements, fileType: 'image', pages };
  } else if (isPdf) {
    try {
      const pdfjsLib = await import('pdfjs-dist');
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;
      
      let pdfText = '';
      const pdfElements: DocumentElement[] = [];
      
      // If forceOcr is true, we skip text extraction and go straight to rendering + OCR
      const useOcr = options.forceOcr || false;

      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale: 1.5 }); // Good scale for display & OCR
        
        // Render page to canvas to get image
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.height = viewport.height;
        canvas.width = viewport.width;

        if (context) {
          // @ts-ignore
          await page.render({ canvasContext: context, viewport, canvas }).promise;
          const pageImage = canvas.toDataURL('image/jpeg', 0.8);
          
          pages.push({
            image: pageImage,
            width: viewport.width,
            height: viewport.height,
            pageNumber: pageNum
          });

          if (useOcr) {
            const { createWorker } = await import('tesseract.js');
            const worker = await createWorker('eng');
            const ret = await worker.recognize(canvas);
            
            pdfText += ret.data.text + '\n';
            const tesseractData = ret.data as TesseractResult;
            const words = tesseractData.words || [];
            
            words.forEach((word: TesseractWord) => {
               pdfElements.push({
                text: word.text,
                bbox: {
                  x0: word.bbox.x0,
                  y0: word.bbox.y0,
                  x1: word.bbox.x1,
                  y1: word.bbox.y1,
                  width: word.bbox.x1 - word.bbox.x0,
                  height: word.bbox.y1 - word.bbox.y0
                },
                confidence: word.confidence,
                page: pageNum
              });
            });
            await worker.terminate();
          } else {
            const textContent = await page.getTextContent();
            
            const imageScale = 1.5;
            const nativeViewport = page.getViewport({ scale: imageScale });

            const pageTextStr = textContent.items
              .filter(isTextItem)
              .map((item) => {
                const typedItem = item as unknown as { str: string; transform: number[]; width: number };
                const tx = typedItem.transform; 
                const x = tx[4];
                const y = tx[5];
                const w = typedItem.width;
                const h = Math.abs(tx[3]);
                
                const [vx, vy] = nativeViewport.convertToViewportPoint(x, y);
                const x0 = vx;
                const y0 = vy - (h * imageScale); 
                const y1 = vy + (h * imageScale * 0.25);
                const x1 = vx + (w * imageScale);
                
                pdfElements.push({
                  text: typedItem.str,
                  bbox: {
                    x0: x0,
                    y0: y0,
                    x1: x1,
                    y1: y1,
                    width: x1 - x0,
                    height: y1 - y0
                  },
                  confidence: 100,
                  page: pageNum
                });
                return typedItem.str;
              }).join(' ');
             pdfText += pageTextStr + '\n';
          }
        }
      }

      // Fallback: If native text was empty and we didn't force OCR, do it now (auto-detect scanned pdf)
      if (!useOcr && pdfText.trim().length < 50) {
        console.log('PDF text content low, running OCR on rendered pages...');

        // Clear text and elements to avoid duplicates/garbage
        pdfText = '';
        // pdfElements.length = 0; // Keep existing elements? No, probably empty or garbage.

        const { createWorker } = await import('tesseract.js');
        const worker = await createWorker('eng');
        
        for (const page of pages) {
           const img = new Image();
           img.src = page.image;
           await new Promise((resolve) => { img.onload = resolve; });
           
           const ret = await worker.recognize(img);
           pdfText += ret.data.text + '\n';
           
           const tesseractData = ret.data as TesseractResult;
           const words = tesseractData.words || [];
           words.forEach((word: TesseractWord) => {
               pdfElements.push({
                text: word.text,
                bbox: {
                  x0: word.bbox.x0,
                  y0: word.bbox.y0,
                  x1: word.bbox.x1,
                  y1: word.bbox.y1,
                  width: word.bbox.x1 - word.bbox.x0,
                  height: word.bbox.y1 - word.bbox.y0
                },
                confidence: word.confidence,
                page: page.pageNumber
              });
            });
        }
        await worker.terminate();
      }

      return { text: pdfText, elements: pdfElements, fileType: 'pdf', metadata: { numPages: pdf.numPages }, pages };
    } catch (pdfErr) {
      console.error('PDF parsing error:', pdfErr);
      throw new Error('Failed to parse PDF content.');
    }
  } else {
    text = await file.text();
    return { text, fileType: 'text' };
  }
}
