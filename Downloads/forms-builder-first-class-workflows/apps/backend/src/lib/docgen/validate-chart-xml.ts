import * as fs from 'fs';
import JSZip from 'jszip';

const uploadDir = '/Users/acro/Downloads/test-grok - Copy/apps/backend/uploads';
const files = fs.readdirSync(uploadDir)
  .filter(f => f.startsWith('charts-tables-test-'))
  .sort()
  .reverse();

if (files.length === 0) {
  console.log('No test documents found');
  process.exit(0);
}

const docPath = `${uploadDir}/${files[0]}`;
console.log('Validating chart XML structure in:', files[0]);
console.log('');

async function validate() {
  const data = fs.readFileSync(docPath);
  const zip = await JSZip.loadAsync(data);

  const mainDoc = await zip.file('word/document.xml')?.async('string');
  if (!mainDoc) {
    console.log('ERROR: word/document.xml not found');
    return;
  }

  console.log('=== XML STRUCTURE VALIDATION ===\n');

  const chartSections = ['Sales Performance Chart', 'Revenue Distribution Chart'];
  
  for (const section of chartSections) {
    const index = mainDoc.indexOf(section);
    if (index !== -1) {
      console.log(`${section}:`);
      
      const contextStart = index;
      const contextEnd = Math.min(mainDoc.length, index + 2000);
      const context = mainDoc.substring(contextStart, contextEnd);
      
      const hasDrawing = context.includes('<w:drawing>');
      const hasInline = context.includes('<wp:inline>');
      const hasExtent = context.includes('<wp:extent');
      const hasBlip = context.includes('<a:blip');
      
      console.log(`  Has <w:drawing>: ${hasDrawing ? '✓' : '✗'}`);
      console.log(`  Has <wp:inline>: ${hasInline ? '✓' : '✗'}`);
      console.log(`  Has <wp:extent>: ${hasExtent ? '✓' : '✗'}`);
      console.log(`  Has <a:blip>: ${hasBlip ? '✓' : '✗'}`);
      
      if (hasDrawing && context.includes('<w:r><w:drawing>')) {
        console.log(`  ✓ Correct structure: <w:r><w:drawing>`);
      } else if (hasDrawing && context.includes('<w:t><w:drawing>')) {
        console.log(`  ✗ WRONG structure: <w:t><w:drawing> (drawing inside text)`);
      } else if (hasDrawing) {
        console.log(`  ? Unknown drawing structure`);
      }
      
      const extentMatch = context.match(/<wp:extent cx="(\d+)" cy="(\d+)"/);
      if (extentMatch) {
        const cx = parseInt(extentMatch[1]);
        const cy = parseInt(extentMatch[2]);
        const widthIn = (cx / 914400).toFixed(2);
        const heightIn = (cy / 914400).toFixed(2);
        console.log(`  Extent: ${widthIn}" x ${heightIn}" (${cx}x${cy} EMUs)`);
        
        if (cx === 95250 && cy === 95250) {
          console.log(`  ⚠️  Very small extent (0.10" x 0.10")`);
        } else if (cx === 5486400 && cy === 3200400) {
          console.log(`  ✓ Expected chart size (6" x 3.5")`);
        }
      }
      
      console.log('');
    }
  }

  console.log('=== CHECKING FOR MALFORMED XML ===\n');

  const malformedCount = (mainDoc.match(/<w:t><w:drawing>/g) || []).length;
  if (malformedCount > 0) {
    console.log(`✗ Found ${malformedCount} malformed structure(s): <w:t><w:drawing>`);
  } else {
    console.log('✓ No malformed structures found');
  }

  const correctCount = (mainDoc.match(/<w:r><w:drawing>/g) || []).length;
  console.log(`✓ Found ${correctCount} correct structure(s): <w:r><w:drawing>`);

  console.log('\n=== FULL DRAWING XML FOR FIRST CHART ===\n');

  const salesIndex = mainDoc.indexOf('Sales Performance Chart');
  if (salesIndex !== -1) {
    const drawingStart = mainDoc.indexOf('<w:drawing>', salesIndex);
    const drawingEnd = mainDoc.indexOf('</w:drawing>', drawingStart) + 11;
    
    if (drawingStart !== -1 && drawingEnd > drawingStart) {
      const drawingXml = mainDoc.substring(drawingStart, drawingEnd);
      
      console.log(drawingXml);
    }
  }

  console.log('\n=== VALIDATION COMPLETE ===');
}

validate().catch(console.error);
