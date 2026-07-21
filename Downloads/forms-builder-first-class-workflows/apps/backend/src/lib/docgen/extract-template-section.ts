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
console.log('Extracting chart placeholder structure from:', files[0]);
console.log('');

async function analyze() {
  const data = fs.readFileSync(docPath);
  const zip = await JSZip.loadAsync(data);

  const mainDoc = await zip.file('word/document.xml')?.async('string');
  if (!mainDoc) {
    console.log('ERROR: word/document.xml not found');
    return;
  }

  console.log('=== LOOKING FOR CHART PLACEHOLDERS ===\n');

  const chartPlaceholders = mainDoc.matchAll(/(?:\{\{\s*chart:([\w.]+)\s*\}\}|«chart:([\w.]+)»)/g);
  
  for (const match of chartPlaceholders) {
    const placeholder = match[0];
    const key = match[1] || match[2];
    const index = match.index;
    
    console.log(`Found placeholder: ${placeholder}`);
    console.log(`Key: ${key}`);
    
    const contextStart = Math.max(0, index - 300);
    const contextEnd = Math.min(mainDoc.length, index + placeholder.length + 300);
    const context = mainDoc.substring(contextStart, contextEnd);
    
    console.log('\nContext:');
    console.log(context.replace(/\n/g, ''));
    console.log('\n' + '-'.repeat(80) + '\n');
  }

  console.log('=== LOOKING FOR PROBLEMATIC DRAWING STRUCTURE ===\n');

  const problemMatches = mainDoc.matchAll(/<w:t><w:drawing>/g);
  
  for (const match of problemMatches) {
    const index = match.index;
    console.log(`Found <w:t><w:drawing> at position ${index}`);
    
    const contextStart = Math.max(0, index - 200);
    const contextEnd = Math.min(mainDoc.length, index + 200);
    const context = mainDoc.substring(contextStart, contextEnd);
    
    console.log('\nContext (with <w:t> and <w:drawing>):');
    console.log(context);
    console.log('\n' + '-'.repeat(80) + '\n');
  }
}

analyze().catch(console.error);
