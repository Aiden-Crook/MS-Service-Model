import * as fs from 'fs';
import * as path from 'path';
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
console.log('Analyzing document:', files[0]);
console.log('Path:', docPath);
console.log('');

async function analyze() {
  const data = fs.readFileSync(docPath);
  const zip = await JSZip.loadAsync(data);

  console.log('=== DOCUMENT STRUCTURE ===');
  
  const mainDoc = await zip.file('word/document.xml')?.async('string');
  if (!mainDoc) {
    console.log('ERROR: word/document.xml not found');
    return;
  }

  console.log('\n1. Checking for chart placeholders...');
  const chartPlaceholders = (mainDoc.match(/\{\{chart:[^}]+\}\}/g) || []).length;
  console.log(`   Remaining placeholders: ${chartPlaceholders}`);

  console.log('\n2. Checking for drawing elements (w:drawing)...');
  const drawingMatches = mainDoc.match(/<w:drawing[\s\S]*?<\/w:drawing>/g) || [];
  console.log(`   Drawing elements found: ${drawingMatches.length}`);

  console.log('\n3. Checking for inline drawings (wp:inline)...');
  const inlineMatches = mainDoc.match(/<wp:inline[\s\S]*?<\/wp:inline>/g) || [];
  console.log(`   Inline elements found: ${inlineMatches.length}`);

  console.log('\n4. Analyzing first inline drawing...');
  if (inlineMatches.length > 0) {
    const firstInline = inlineMatches[0];
    if (!firstInline) {
      console.log('   ✗ Inline element is empty');
      return;
    }

    const blipMatches = firstInline.match(/<a:blip[^>]*r:embed="([^"]+)"/);
    if (blipMatches) {
      console.log(`   ✓ Found blip with relationship: ${blipMatches[1]}`);
    } else {
      console.log('   ✗ No blip element found');
    }

    const extentMatches = firstInline.match(/<wp:extent cx="(\d+)" cy="(\d+)"/);
    if (extentMatches) {
      const cx = parseInt(extentMatches[1]);
      const cy = parseInt(extentMatches[2]);
      const widthIn = (cx / 914400).toFixed(2);
      const heightIn = (cy / 914400).toFixed(2);
      console.log(`   ✓ Extent: ${widthIn}" x ${heightIn}" (${cx}x${cy} EMUs)`);
    } else {
      console.log('   ✗ No extent element found');
    }
  }

  console.log('\n5. Checking media files...');
  const mediaFiles = Object.keys(zip.files).filter(f => f.startsWith('word/media/'));
  console.log(`   Media files found: ${mediaFiles.length}`);
  for (const file of mediaFiles) {
    const content = await zip.file(file)?.async('base64');
    if (content) {
      const size = Math.round(content.length * 0.75);
      console.log(`   - ${file} (${size} bytes)`);
      
      if (content.length > 100) {
        const header = content.substring(0, 100);
        console.log(`     PNG header: ${header.substring(0, 50)}...`);
      }
    }
  }

  console.log('\n6. Checking relationships...');
  const rels = await zip.file('word/_rels/document.xml.rels')?.async('string');
  if (rels) {
    const imageRels = rels.match(/<Relationship[^>]*Type="[^"]*image"[^>]*\/>/g) || [];
    console.log(`   Image relationships: ${imageRels.length}`);
    for (const rel of imageRels) {
      const idMatch = rel.match(/Id="([^"]+)"/);
      const targetMatch = rel.match(/Target="([^"]+)"/);
      if (idMatch && targetMatch) {
        console.log(`   - ${idMatch[1]} → ${targetMatch[1]}`);
      }
    }
  }

  console.log('\n7. Checking Content Types...');
  const contentTypes = await zip.file('[Content_Types].xml')?.async('string');
  if (contentTypes) {
    const pngDefault = contentTypes.match(/<Default[^>]*Extension="png"[^>]*\/>/);
    const pngOverride = contentTypes.match(/<Override[^>]*ContentType="image\/png"[^>]*\/>/g);
    
    if (pngDefault) {
      console.log('   ✓ PNG Default content type found');
    } else if (pngOverride && pngOverride.length > 0) {
      console.log(`   ✓ PNG Override content types found: ${pngOverride.length}`);
    } else {
      console.log('   ✗ PNG content type NOT found');
    }
  }

  console.log('\n8. Sample document content around chart section...');
  const chartSection = mainDoc.substring(
    mainDoc.indexOf('Sales Performance Chart'),
    Math.min(mainDoc.indexOf('Sales Performance Chart') + 500, mainDoc.length)
  );
  console.log(chartSection);

  console.log('\n9. Full first drawing element XML...');
  if (drawingMatches.length > 0) {
    console.log(drawingMatches[0]);
  }

  console.log('\n=== DIAGNOSIS COMPLETE ===');
}

analyze().catch(console.error);
