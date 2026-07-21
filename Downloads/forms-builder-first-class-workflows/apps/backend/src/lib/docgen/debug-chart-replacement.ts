import fs from 'fs';
import path from 'path';
import PizZip from 'pizzip';

// Debug chart replacement to see if placeholders are being replaced
const debugChartReplacement = async () => {
  const docPath = '/Users/acro/Downloads/test-grok - Copy/apps/backend/uploads/charts-tables-test-2026-01-20T13-03-14.docx';
  
  if (!fs.existsSync(docPath)) {
    console.log('Document not found:', docPath);
    return;
  }

  const buffer = fs.readFileSync(docPath);
  const zip = new PizZip(buffer);
  
  console.log('=== CHART REPLACEMENT ANALYSIS ===');
  
  // Check the main document content
  const documentContent = zip.file('word/document.xml')?.asText() || '';
  
  // Look for chart placeholders or chart drawings
  const hasSalesChartPlaceholder = documentContent.includes('{{chart:salesChart}}') || documentContent.includes('chart:salesChart');
  const hasRevenueChartPlaceholder = documentContent.includes('{{chart:revenueChart}}') || documentContent.includes('chart:revenueChart');
  
  console.log('Sales chart placeholder found:', hasSalesChartPlaceholder);
  console.log('Revenue chart placeholder found:', hasRevenueChartPlaceholder);
  
  // Look for actual chart drawings
  const hasChartDrawings = documentContent.includes('<w:drawing>') && documentContent.includes('chart');
  console.log('Chart drawings found in document:', hasChartDrawings);
  
  // Count chart drawings
  const drawingMatches = documentContent.match(/<w:drawing>/g) || [];
  console.log('Number of drawing elements:', drawingMatches.length);
  
  // Extract a snippet around where charts should be
  const chartSection = documentContent.match(/Sales Performance Chart:[\s\S]*?Revenue Distribution Chart:[\s\S]*?(<w:p>[\s\S]*?<\/w:p>){4}/);
  
  if (chartSection) {
    console.log('\n=== CHART SECTION CONTENT ===');
    console.log(chartSection[0]);
  } else {
    console.log('\nChart section not found in document');
    
    // Try to find any content around chart-related text
    const salesChartText = documentContent.match(/Sales Performance Chart:[\s\S]*?<\/w:p>/);
    const revenueChartText = documentContent.match(/Revenue Distribution Chart:[\s\S]*?<\/w:p>/);
    
    if (salesChartText) {
      console.log('\nSales Performance Chart section:');
      console.log(salesChartText[0]);
    }
    
    if (revenueChartText) {
      console.log('\nRevenue Distribution Chart section:');
      console.log(revenueChartText[0]);
    }
  }
  
  // Check relationships
  const relsContent = zip.file('word/_rels/document.xml.rels')?.asText() || '';
  const chartRels = relsContent.match(/charts\/chart/g) || [];
  console.log('\nChart relationships found:', chartRels.length);
  
  console.log('\n=== ANALYSIS COMPLETE ===');
};

debugChartReplacement().catch(console.error);