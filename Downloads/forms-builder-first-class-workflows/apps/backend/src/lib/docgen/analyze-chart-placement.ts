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
console.log('Analyzing chart placement in:', files[0]);
console.log('');

async function analyze() {
  const data = fs.readFileSync(docPath);
  const zip = await JSZip.loadAsync(data);

  const mainDoc = await zip.file('word/document.xml')?.async('string');
  if (!mainDoc) {
    console.log('ERROR: word/document.xml not found');
    return;
  }

  console.log('=== ALL DRAWING ELEMENTS IN DOCUMENT ===\n');

  const drawingMatches = mainDoc.matchAll(/<w:drawing>[\s\S]*?<\/w:drawing>/g);
  let drawingCount = 0;

  for (const match of drawingMatches) {
    drawingCount++;
    const drawing = match[0];

    console.log(`Drawing #${drawingCount}:`);

    const extentMatch = drawing.match(/<wp:extent cx="(\d+)" cy="(\d+)"/);
    if (extentMatch) {
      const cx = parseInt(extentMatch[1]);
      const cy = parseInt(extentMatch[2]);
      const widthIn = (cx / 914400).toFixed(2);
      const heightIn = (cy / 914400).toFixed(2);
      console.log(`  Extent: ${widthIn}" x ${heightIn}" (${cx}x${cy} EMUs)`);
    }

    const blipMatch = drawing.match(/<a:blip[^>]*r:embed="([^"]+)"/);
    if (blipMatch) {
      console.log(`  Relationship: ${blipMatch[1]}`);
    }

    const docPrMatch = drawing.match(/<wp:docPr id="(\d+)" name="([^"]+)"/);
    if (docPrMatch) {
      console.log(`  ID: ${docPrMatch[1]}, Name: ${docPrMatch[2]}`);
    }

    console.log('');
  }

  console.log(`\nTotal drawings: ${drawingCount}`);

  console.log('\n=== CHECKING CHART SECTIONS ===\n');

  const chartSections = ['Sales Performance Chart', 'Revenue Distribution Chart'];
  for (const section of chartSections) {
    const index = mainDoc.indexOf(section);
    if (index !== -1) {
      const context = mainDoc.substring(index, index + 1000);
      console.log(`${section}:`);
      
      const hasDrawing = context.includes('<w:drawing>');
      const extentMatch = context.match(/<wp:extent cx="(\d+)" cy="(\d+)"/);
      
      if (hasDrawing && extentMatch) {
        const cx = parseInt(extentMatch[1]);
        const cy = parseInt(extentMatch[2]);
        const widthIn = (cx / 914400).toFixed(2);
        const heightIn = (cy / 914400).toFixed(2);
        console.log(`  ✓ Has drawing with extent: ${widthIn}" x ${heightIn}"`);
      } else if (hasDrawing) {
        console.log('  ✓ Has drawing (no extent found)');
      } else {
        console.log('  ✗ No drawing found');
      }
      
      console.log('');
    } else {
      console.log(`${section}: NOT FOUND\n`);
    }
  }

  console.log('\n=== CHECKING FOR PLACEHOLDER IMAGES ===\n');

  const mediaFiles = Object.keys(zip.files).filter(f => f.startsWith('word/media/'));
  console.log(`Media files found: ${mediaFiles.length}`);
  
  for (const file of mediaFiles) {
    const content = await zip.file(file)?.async('base64');
    if (content) {
      const size = content.length * 0.75;
      
      const contentPreview = content.substring(0, 50);
      console.log(`\n${file}:`);
      console.log(`  Size: ${Math.round(size)} bytes`);
      console.log(`  Header: ${contentPreview}...`);
      
      if (size < 500) {
        console.log(`  ⚠️  This is a very small file (likely a placeholder)`);
      }
    }
  }
}

analyze().catch(console.error);
