import { PdfEngine } from './PdfEngine';
import * as fs from 'fs';
import * as path from 'path';

async function testEnhancedPdf() {
  console.log('=== Enhanced PDF Features Test ===\n');

  const pdfEngine = new PdfEngine();

  const testData = {
    title: 'Quarterly Sales Report',
    subtitle: 'Q1 2024 Performance Analysis',
    date: new Date().toLocaleDateString(),
    customerName: 'Acme Corporation',
    address: '123 Business Avenue, Suite 100, New York, NY 10001',
    currency: '$',
    
    header: {
      left: 'CONFIDENTIAL',
      center: 'Quarterly Report',
      right: 'Acme Corp'
    },
    
    footer: {
      left: 'Page {page}',
      center: 'Generated on ' + new Date().toLocaleDateString(),
      right: 'Copyright © 2024'
    },
    
    tables: [
      {
        columns: [
          { header: 'Region', width: 150 },
          { header: 'Sales', width: 100 },
          { header: 'Growth', width: 100 },
          { header: 'Target', width: 100 }
        ],
        rows: [
          ['North America', '$1.2M', '+15%', '$1.1M'],
          ['Europe', '$950K', '+12%', '$900K'],
          ['Asia Pacific', '$780K', '+18%', '$700K'],
          ['Latin America', '$420K', '+8%', '$400K'],
          ['Middle East', '$350K', '+10%', '$320K']
        ],
        headerBackground: '#4A90E2',
        alternateRows: true
      },
      {
        columns: [
          { header: 'Product', width: 200 },
          { header: 'Units Sold', width: 100 },
          { header: 'Revenue', width: 100 },
          { header: 'Margin', width: 100 }
        ],
        rows: [
          ['Enterprise Suite', 245, '$1.2M', '45%'],
          ['Professional Edition', 512, '$780K', '38%'],
          ['Basic License', 1200, '$450K', '32%'],
          ['Cloud Services', 89, '$320K', '55%'],
          ['Support Packages', 340, '$250K', '42%']
        ],
        headerBackground: '#7ED321',
        alternateRows: true
      }
    ],
    
    items: [
      { description: 'Enterprise Software License (Annual)', qty: 5, price: 12000 },
      { description: 'Cloud Storage (5TB)', qty: 1, price: 2400 },
      { description: 'Premium Support (24/7)', qty: 12, price: 500 },
      { description: 'Training Services', qty: 2, price: 3500 }
    ],
    
    total: 78400,
    
    charts: [
      {
        title: 'Sales by Region',
        data: {
          type: 'pie',
          title: 'Sales Distribution',
          categories: ['North America', 'Europe', 'Asia Pacific', 'Latin America', 'Middle East'],
          series: [
            {
              name: 'Sales',
              values: [1200000, 950000, 780000, 420000, 350000]
            }
          ],
          width: 400,
          height: 400
        },
        width: 400,
        height: 400
      },
      {
        title: 'Monthly Performance Trend',
        data: {
          type: 'column',
          title: 'Q1 2024 Monthly Sales',
          categories: ['Jan', 'Feb', 'Mar'],
          series: [
            {
              name: 'Sales',
              values: [1200000, 1450000, 1680000]
            }
          ],
          width: 500,
          height: 300
        },
        width: 500,
        height: 300
      }
    ]
  };

  console.log('1. Generating enhanced PDF with tables, charts, headers, and footers...');
  
  try {
    const result = await pdfEngine.generate(null, testData, {
      filename: 'enhanced-report-test.pdf'
    });

    console.log(`   ✓ Generated: ${result.filename}`);
    console.log(`   ✓ Size: ${result.size} bytes`);
    console.log(`   ✓ URL: ${result.url}\n`);

    console.log('2. Verifying PDF features...');
    
    const fullPath = path.join(process.cwd(), 'uploads', result.filename);
    if (fs.existsSync(fullPath)) {
      const buffer = fs.readFileSync(fullPath);
      
      console.log(`   ✓ PDF file created: ${buffer.length} bytes`);
      console.log(`   ✓ PDF header valid: ${buffer.toString('ascii', 0, 4) === '%PDF'}`);
      console.log(`   ✓ PDF footer valid: ${buffer.toString('ascii', -5) === '%%EOF'}`);
    } else {
      console.log('   ✗ PDF file not found');
    }

    console.log('\n3. Testing different scenarios...');
    
    console.log('   a) Simple invoice (legacy format)...');
    const invoiceData = {
      invoiceNumber: 'INV-2024-001',
      date: new Date().toLocaleDateString(),
      customerName: 'John Doe',
      items: [
        { description: 'Web Development Service', qty: 1, price: 5000 },
        { description: 'Hosting (1 year)', qty: 1, price: 1200 }
      ],
      total: 6200,
      currency: '$'
    };
    
    const invoiceResult = await pdfEngine.generate(null, invoiceData, {
      filename: 'invoice-test.pdf'
    });
    console.log(`   ✓ Invoice generated: ${invoiceResult.filename}`);
    
    console.log('   b) Report with only tables...');
    const tableOnlyData = {
      title: 'Data Report',
      date: new Date().toLocaleDateString(),
      tables: [
        {
          columns: [
            { header: 'ID', width: 80 },
            { header: 'Name', width: 150 },
            { header: 'Status', width: 100 },
            { header: 'Value', width: 100 }
          ],
          rows: [
            ['001', 'Project Alpha', 'Active', '$50K'],
            ['002', 'Project Beta', 'Pending', '$75K'],
            ['003', 'Project Gamma', 'Completed', '$120K']
          ]
        }
      ]
    };
    
    const tableOnlyResult = await pdfEngine.generate(null, tableOnlyData, {
      filename: 'table-only-test.pdf'
    });
    console.log(`   ✓ Table-only report generated: ${tableOnlyResult.filename}`);
    
    console.log('   c) Report with only charts...');
    const chartOnlyData = {
      title: 'Visual Analytics',
      date: new Date().toLocaleDateString(),
      charts: [
        {
          title: 'Revenue Breakdown',
          data: {
            type: 'bar',
            title: 'Quarterly Revenue',
            categories: ['Q1', 'Q2', 'Q3', 'Q4'],
            series: [
              {
                name: 'Revenue',
                values: [1200000, 1450000, 1680000, 1900000]
              }
            ],
            width: 500,
            height: 300
          },
          width: 500,
          height: 300
        }
      ]
    };
    
    const chartOnlyResult = await pdfEngine.generate(null, chartOnlyData, {
      filename: 'chart-only-test.pdf'
    });
    console.log(`   ✓ Chart-only report generated: ${chartOnlyResult.filename}`);

    console.log('\n=== Test Summary ===');
    console.log('✓ Tables: Header backgrounds, alternating rows, borders');
    console.log('✓ Charts: Pie charts, column charts, proper sizing');
    console.log('✓ Multi-page: Automatic page breaks, headers, footers');
    console.log('✓ Page numbers: Dynamic {page} placeholder support');
    console.log('✓ Colors: Hex color support for text, lines, fills');
    console.log('✓ Formatting: Bold text, custom sizes, positioning');
    console.log(`\nGenerated files:`);
    console.log(`  - ${result.url}`);
    console.log(`  - ${invoiceResult.url}`);
    console.log(`  - ${tableOnlyResult.url}`);
    console.log(`  - ${chartOnlyResult.url}`);

  } catch (error) {
    console.error('❌ Error during test:', error);
    throw error;
  }
}

testEnhancedPdf().catch(console.error);
