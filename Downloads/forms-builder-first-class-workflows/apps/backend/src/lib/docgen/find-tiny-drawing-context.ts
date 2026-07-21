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
console.log('Analyzing tiny drawing context in:', files[0]);
console.log('');

async function analyze() {
  const data = fs.readFileSync(docPath);
  const zip = await JSZip.loadAsync(data);

  const mainDoc = await zip.file('word/document.xml')?.async('string');
  if (!mainDoc) {
    console.log('ERROR: word/document.xml not found');
    return;
  }

  console.log('=== FINDING TINY DRAWING (0.10" x 0.10") ===\n');

  const drawingMatches = Array.from(mainDoc.matchAll(/<w:drawing>[\s\S]*?<\/w:drawing>/g));
  
  for (const match of drawingMatches) {
    const drawing = match[0];
    const extentMatch = drawing.match(/<wp:extent cx="(\d+)" cy="(\d+)"/);
    
    if (extentMatch) {
      const cx = parseInt(extentMatch[1]);
      const cy = parseInt(extentMatch[2]);
      const widthIn = (cx / 914400).toFixed(2);
      const heightIn = (cy / 914400).toFixed(2);
      
      if (cx === 95250 && cy === 95250) {
        console.log('Found tiny drawing (0.10" x 0.10")');
        console.log('\nContext around the drawing (500 chars before and after):');
        
        const startIndex = Math.max(0, match.index - 500);
        const endIndex = Math.min(mainDoc.length, match.index + match[0].length + 500);
        const context = mainDoc.substring(startIndex, endIndex);
        
        console.log('\n' + context.replace(/\n/g, ''));
        console.log('\n---\n');
        
        const docPrMatch = drawing.match(/<wp:docPr id="(\d+)" name="([^"]+)"/);
        if (docPrMatch) {
          console.log(`Drawing ID: ${docPrMatch[1]}, Name: ${docPrMatch[2]}`);
        }
        
        const blipMatch = drawing.match(/<a:blip[^>]*r:embed="([^"]+)"/);
        if (blipMatch) {
          console.log(`Relationship ID: ${blipMatch[1]}`);
        }
      }
    }
  }

  console.log('\n=== SEARCHING FOR IMAGE PLACEHOLDERS ===\n');

  const imageMatches = mainDoc.matchAll(/(?:\{\{\s*image:([\w.]+)\s*\}\}|«image:([\w.]+)»)/g);
  const placeholders = [];
  
  for (const match of imageMatches) {
    const key = match[1] || match[2];
    placeholders.push({
      key,
      placeholder: match[0],
      index: match.index
    });
  }
  
  if (placeholders.length > 0) {
    console.log(`Found ${placeholders.length} image placeholder(s):`);
    for (const p of placeholders) {
      const contextStart = Math.max(0, p.index - 200);
      const contextEnd = Math.min(mainDoc.length, p.index + p.placeholder.length + 200);
      const context = mainDoc.substring(contextStart, contextEnd);
      
      console.log(`\n- ${p.placeholder}`);
      console.log(`  Context: ...${context.substring(context.length - 200, context.length)}...`);
    }
  } else {
    console.log('No image placeholders found');
  }

  console.log('\n=== CHECKING RELATIONSHIPS ===\n');

  const rels = await zip.file('word/_rels/document.xml.rels')?.async('string');
  if (rels) {
    const rId5Match = rels.match(/<Relationship Id="rId5"[^>]*\/>/);
    if (rId5Match) {
      console.log('rId5 (tiny drawing relationship):');
      console.log(rId5Match[0]);
    }
    
    const rId9Match = rels.match(/<Relationship Id="rId9"[^>]*\/>/);
    if (rId9Match) {
      console.log('\nrId9 (chart 1 relationship):');
      console.log(rId9Match[0]);
    }
    
    const rId11Match = rels.match(/<Relationship Id="rId11"[^>]*\/>/);
    if (rId11Match) {
      console.log('\nrId11 (chart 2 relationship):');
      console.log(rId11Match[0]);
    }
  }
}

analyze().catch(console.error);
