import * as fs from 'fs';
import * as path from 'path';

// Simple test to check table rendering in the generated document
const debugTableTest = async () => {
  const docPath = '/Users/acro/Downloads/test-grok - Copy/apps/backend/uploads/charts-tables-test-2026-01-20T12-51-06.docx';
  
  if (!fs.existsSync(docPath)) {
    console.log('Document not found:', docPath);
    return;
  }

  // Read the document content
  const docBuffer = fs.readFileSync(docPath);
  
  // Extract document.xml to check table structure
  const JSZip = require('jszip');
  const zip = await JSZip.loadAsync(docBuffer);
  
  const documentXml = await zip.file('word/document.xml')?.async('text');
  if (!documentXml) {
    console.log('Could not read document.xml');
    return;
  }

  // Check if tables are properly formatted
  console.log('=== TABLE STRUCTURE ANALYSIS ===');
  
  // Look for table elements
  const hasTableElements = documentXml.includes('<w:tbl>');
  const hasTableRows = documentXml.includes('<w:tr>');
  const hasTableCells = documentXml.includes('<w:tc>');
  
  console.log('Has table elements (<w:tbl>):', hasTableElements);
  console.log('Has table rows (<w:tr>):', hasTableRows);
  console.log('Has table cells (<w:tc>):', hasTableCells);
  
  // Check if raw XML is showing (bad)
  const hasRawXmlTags = documentXml.includes('&lt;w:tbl&gt;') || documentXml.includes('<w:tbl>');
  console.log('Has raw XML tags (bad):', hasRawXmlTags);
  
  // Extract a sample of table content
  const tableMatch = documentXml.match(/<w:tbl>[\s\S]*?<\/w:tbl>/);
  if (tableMatch) {
    console.log('\n=== SAMPLE TABLE CONTENT ===');
    console.log(tableMatch[0].substring(0, 500) + '...');
    
    // Check for actual data in the table
    const hasDataContent = tableMatch[0].includes('Product A') || 
                          tableMatch[0].includes('12000') || 
                          tableMatch[0].includes('Total Revenue');
    console.log('Has actual data content:', hasDataContent);
    
    // Extract text content from table cells
    const cellTextMatches = tableMatch[0].match(/<w:t>([^<]+)<\/w:t>/g);
    if (cellTextMatches) {
      console.log('\n=== TABLE DATA SAMPLES ===');
      const sampleTexts = cellTextMatches.slice(0, 10).map((match: string) => 
        match.replace(/<w:t>([^<]+)<\/w:t>/, '$1')
      );
      console.log('Sample cell contents:', sampleTexts);
    }
  } else {
    console.log('\nNo complete table structures found');
  }
  
  console.log('\n=== ANALYSIS COMPLETE ===');
};

debugTableTest().catch(console.error);