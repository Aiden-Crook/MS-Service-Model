import { DocumentElement } from './document-parser';

export interface DetectedField {
  id: string;
  label: string;
  type: string;
  bbox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  page?: number;
  confidence: number;
}

// Helper to group elements into logical lines based on Y-coordinate overlap
// AND respecting column gaps
function groupIntoLinesAndColumns(elements: DocumentElement[]): DocumentElement[][] {
  const sorted = [...elements].sort((a, b) => a.bbox.y0 - b.bbox.y0);
  const lines: DocumentElement[][] = [];
  
  if (sorted.length === 0) return lines;

  let currentLine: DocumentElement[] = [sorted[0]];
  let currentLineY = sorted[0].bbox.y0 + (sorted[0].bbox.height / 2);

  for (let elementIndex = 1; elementIndex < sorted.length; elementIndex++) {
    const item = sorted[elementIndex];
    const itemCenterY = item.bbox.y0 + (item.bbox.height / 2);
    
    // If vertical center is within the previous item's height (roughly), consider it same line
    const threshold = (currentLine[0].bbox.height / 2) + 5; // 5px buffer

    if (Math.abs(itemCenterY - currentLineY) < threshold) {
      currentLine.push(item);
    } else {
      // Process current line: Split by large horizontal gaps (columns)
      currentLine.sort((a, b) => a.bbox.x0 - b.bbox.x0);
      
      const segmentedLines = splitLineByGaps(currentLine);
      lines.push(...segmentedLines);
      
      currentLine = [item];
      currentLineY = itemCenterY;
    }
  }
  
  // Push last line
  if (currentLine.length > 0) {
    currentLine.sort((a, b) => a.bbox.x0 - b.bbox.x0);
    const segmentedLines = splitLineByGaps(currentLine);
    lines.push(...segmentedLines);
  }

  return lines;
}

function splitLineByGaps(line: DocumentElement[]): DocumentElement[][] {
  if (line.length <= 1) return [line];

  const segments: DocumentElement[][] = [];
  let currentSegment: DocumentElement[] = [line[0]];

  for (let lineElementIndex = 1; lineElementIndex < line.length; lineElementIndex++) {
    const prev = line[lineElementIndex-1];
    const curr = line[lineElementIndex];
    
    // Calculate gap
    const gap = curr.bbox.x0 - prev.bbox.x1;
    
    // Determine threshold for "column gap"
    // Typically a space is small, a column gap is larger.
    // Let's assume average char width is approx height / 2
    const avgCharWidth = prev.bbox.height / 2;
    // Reduced threshold to better detect columns in dense forms or poor OCR
    const columnGapThreshold = avgCharWidth * 2.5; 

    if (gap > columnGapThreshold) {
      // Split!
      segments.push(currentSegment);
      currentSegment = [curr];
    } else {
      currentSegment.push(curr);
    }
  }
  segments.push(currentSegment);
  return segments;
}

export function detectFieldsFromLayout(elements: DocumentElement[]): DetectedField[] {
  const fields: DetectedField[] = [];
  // Pre-filter noise: remove tiny elements or huge elements that might be artifacts
  const cleanElements = elements.filter(e => e.text.trim().length > 0);
  
  const lines = groupIntoLinesAndColumns(cleanElements);
  let idCounter = 1;

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const line = lines[lineIndex];
    const lineText = line.map(e => e.text).join(' ').trim();
    if (!lineText) continue;

    // Skip if text is too long (likely a paragraph/instruction)
    if (lineText.length > 100) continue;
    
    // Skip if text looks like a page number or header artifact
    if (/^Page \d+ of \d+$/i.test(lineText)) continue;
    if (/^Queensland Racing Integrity/i.test(lineText)) continue;

    // --- Strategy 1: Explicit "Label:" ---
    const colonMatch = lineText.match(/^([a-zA-Z0-9\s\/\(\)\-\.]+):/);
    if (colonMatch) {
      const labelText = colonMatch[1].trim();
      
      // Validation: Label shouldn't be too long
      if (labelText.length > 2 && labelText.length < 60) {
        const type = inferTypeFromLabel(labelText);
        fields.push({
          id: `field-ocr-${idCounter++}`,
          label: labelText,
          type,
          bbox: calculateBBox(line),
          page: line[0]?.page,
          confidence: 0.9
        });
        continue; 
      }
    }

    // --- Strategy 2: Underscore lines "Name ______" ---
    if (lineText.includes('_')) {
      const parts = lineText.split('_');
      const labelCandidate = parts[0].trim();
      
      if (labelCandidate.length > 2 && labelCandidate.length < 60) {
         // Filter out noise like "Page 1 of 3 ____"
         if (/Page \d/.test(labelCandidate)) continue;

         const type = inferTypeFromLabel(labelCandidate);
         
         // We want the bbox of just the label part, not the underscores
         // Find words that belong to label
         const labelWords = line.filter(w => labelCandidate.includes(w.text));
         const bbox = labelWords.length > 0 ? calculateBBox(labelWords) : calculateBBox(line);

         fields.push({
            id: `field-ocr-${idCounter++}`,
            label: labelCandidate,
            type,
            bbox,
            page: line[0]?.page,
            confidence: 0.85
         });
         continue;
      }
    }

    // --- Strategy 3: Generic Label Detection (Structure & Heuristics) ---
    // Looks for short text that looks like a label (Title Case, short length)
    // This replaces the hardcoded "common labels" list to be more dynamic
    if (isLikelyLabel(lineText)) {
       const type = inferTypeFromLabel(lineText);
       fields.push({
          id: `field-ocr-${idCounter++}`,
          label: lineText,
          type,
          bbox: calculateBBox(line),
          page: line[0]?.page,
          confidence: 0.6 // Lower confidence as it relies on heuristics
       });
    }
  }

  // Post-processing: Remove duplicates or overlapping fields
  return dedupFields(fields);
}

function inferTypeFromLabel(label: string): string {
  const l = label.toLowerCase();
  if (/date|dob|birth|day|month|year/.test(l)) return 'date';
  if (/email|e-mail/.test(l)) return 'email';
  if (/phone|tel|mobile|fax|cell/.test(l)) return 'tel';
  if (/number|amount|qty|quantity|postcode|zip/.test(l)) return 'number';
  if (/address|suburb|city|state|street/.test(l)) return 'text'; 
  if (/checkbox|tick|select/.test(l)) return 'checkbox';
  if (/signature|sign/.test(l)) return 'signature';
  return 'text';
}

// Dynamic heuristic to check if text looks like a label
function isLikelyLabel(text: string): boolean {
  // 1. Length check: Labels are usually short (e.g., "First Name", "Street Address")
  // But not too short (e.g., "I", "a")
  if (text.length < 3 || text.length > 40) return false;

  // 2. Word count: Usually 1-5 words
  const words = text.split(/\s+/);
  if (words.length > 5) return false;

  // 3. Character check: Should be mostly letters
  // Allow some punctuation like /, (, ), - but mostly letters
  if (!/^[a-zA-Z0-9\s\/\(\)\-\.]+$/.test(text)) return false;

  // 4. Stop word check: Shouldn't be just stop words (e.g. "and then", "of the")
  // This is a simple check, can be expanded
  const stopWords = ['the', 'and', 'of', 'to', 'in', 'is', 'it', 'or'];
  if (stopWords.includes(text.toLowerCase())) return false;

  // 5. "Bad" OCR artifacts often look like "lIl1" or random chars
  // Hard to detect perfectly without dictionary, but we can check for vowel/consonant ratio or similar
  // For now, let's assume the regex above handles garbage chars.

  return true;
}

function calculateBBox(elements: DocumentElement[]) {
  if (elements.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  
  const minX = Math.min(...elements.map(e => e.bbox.x0));
  const minY = Math.min(...elements.map(e => e.bbox.y0));
  const maxX = Math.max(...elements.map(e => e.bbox.x1));
  const maxY = Math.max(...elements.map(e => e.bbox.y1));
  
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY
  };
}

function dedupFields(fields: DetectedField[]): DetectedField[] {
  const unique: DetectedField[] = [];
  
  fields.forEach(f => {
    // Check if we already have a field with this label (fuzzy match)
    const exists = unique.find(u => u.label.toLowerCase() === f.label.toLowerCase());
    
    if (!exists) {
      unique.push(f);
    } else {
      // If exists, maybe keep the one with higher confidence or better bbox?
      // For now, just keep the first one
    }
  });
  
  return unique;
}
