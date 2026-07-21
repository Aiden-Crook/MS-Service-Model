import fs from 'fs';
import PizZip from 'pizzip';

// Debug the actual document content to see what's happening with chart replacement
const debugDocumentContent = async () => {
  const docPath = '/Users/acro/Downloads/test-grok - Copy/apps/backend/uploads/charts-tables-test-2026-01-20T13-03-14.docx';
  
  if (!fs.existsSync(docPath)) {
    console.log('Document not found:', docPath);
    return;
  }

  const buffer = fs.readFileSync(docPath);
  const zip = new PizZip(buffer);
  
  console.log('=== DOCUMENT CONTENT ANALYSIS ===');
  
  // Get the main document content
  const documentContent = zip.file('word/document.xml')?.asText() || '';
  
  // Find the exact section where charts should be
  const salesChartIndex = documentContent.indexOf('Sales Performance Chart:');
  const revenueChartIndex = documentContent.indexOf('Revenue Distribution Chart:');
  
  if (salesChartIndex !== -1) {
    console.log('\n=== SALES CHART SECTION (200 chars after label) ===');
    console.log(documentContent.substring(salesChartIndex, salesChartIndex + 200));
  }
  
  if (revenueChartIndex !== -1) {
    console.log('\n=== REVENUE CHART SECTION (200 chars after label) ===');
    console.log(documentContent.substring(revenueChartIndex, revenueChartIndex + 200));
  }
  
  // Look for any drawing elements near these positions
  const drawingPositions = [];
  let pos = -1;
  while ((pos = documentContent.indexOf('<w:drawing>', pos + 1)) !== -1) {
    drawingPositions.push(pos);
  }
  
  console.log('\n=== DRAWING ELEMENT POSITIONS ===');
  console.log('Found', drawingPositions.length, 'drawing elements at positions:', drawingPositions);
  
  // Check if drawings are near chart labels
  drawingPositions.forEach((drawingPos, index) => {
    const nearSalesChart = salesChartIndex !== -1 && Math.abs(drawingPos - salesChartIndex) < 500;
    const nearRevenueChart = revenueChartIndex !== -1 && Math.abs(drawingPos - revenueChartIndex) < 500;
    
    if (nearSalesChart || nearRevenueChart) {
      console.log(`\nDrawing ${index + 1} (position ${drawingPos}):`);
      console.log('Near sales chart:', nearSalesChart);
      console.log('Near revenue chart:', nearRevenueChart);
      
      // Show the drawing content
      const drawingEnd = documentContent.indexOf('</w:drawing>', drawingPos);
      if (drawingEnd !== -1) {
        const drawingContent = documentContent.substring(drawingPos, drawingEnd + '</w:drawing>'.length);
        console.log('Drawing content (first 200 chars):', drawingContent.substring(0, 200));
        
        // Check if this is a chart drawing
        const isChart = drawingContent.includes('chart') || drawingContent.includes('Chart');
        console.log('Is chart drawing:', isChart);
      }
    }
  });
  
  console.log('\n=== ANALYSIS COMPLETE ===');
};

debugDocumentContent().catch(console.error);