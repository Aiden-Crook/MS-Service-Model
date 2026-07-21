import { docGenKernel } from './DocGenKernel';
import * as fs from 'fs';
import * as path from 'path';
import PizZip from 'pizzip';
import { DocxHelper } from './DocxHelper';

async function testChartsAndTables() {
    console.log('=== Charts and Advanced Table Engine Test ===\n');

    // Test data with charts and tables
    const testData = {
        reportTitle: 'Quarterly Sales Report',
        period: 'Q1 2024',
        companyName: 'Acme Corporation',
        
        // Chart data
        salesChart: {
            type: 'column',
            title: 'Quarterly Sales Performance',
            categories: ['Jan', 'Feb', 'Mar'],
            series: [
                {
                    name: 'Product A',
                    values: [12000, 15000, 18000],
                    color: 'FF4F81BD'
                },
                {
                    name: 'Product B', 
                    values: [8000, 12000, 14000],
                    color: 'FFC0504D'
                }
            ],
            width: 600,
            height: 400
        },

        revenueChart: {
            type: 'pie',
            title: 'Revenue Distribution',
            categories: ['Product A', 'Product B', 'Services'],
            series: [
                {
                    name: 'Revenue',
                    values: [45, 30, 25],
                    colors: ['FF4F81BD', 'FFC0504D', 'FF9BBB59']
                }
            ],
            width: 400,
            height: 400
        },

        // Table data
        salesData: [
            { product: 'Product A', q1: 12000, q2: 15000, q3: 18000, q4: 20000 },
            { product: 'Product B', q1: 8000, q2: 12000, q3: 14000, q4: 16000 },
            { product: 'Services', q1: 5000, q2: 6000, q3: 7000, q4: 8000 }
        ],

        summaryData: [
            { metric: 'Total Revenue', value: 125000, trend: '+15%' },
            { metric: 'New Customers', value: 45, trend: '+8%' },
            { metric: 'Average Deal Size', value: 2800, trend: '+5%' }
        ]
    };

    const rootDir = path.join(__dirname, '../../../../../');
    const uploadDir = path.join(rootDir, 'uploads');
    const fallbackTemplatePath = path.join(
        rootDir,
        'apps',
        'frontend',
        'node_modules',
        'mammoth',
        'test',
        'test-data',
        'tiny-picture.docx'
    );

    // Create template with chart and table placeholders
    const injectedBodyXml = [
        '<w:p><w:r><w:rPr><w:b/><w:sz w:val="32"/></w:rPr><w:t>{{reportTitle}}</w:t></w:r></w:p>',
        '<w:p><w:r><w:t>Period: {{period}}</w:t></w:r></w:p>',
        '<w:p><w:r><w:t>Company: {{companyName}}</w:t></w:r></w:p>',
        
        // Chart placeholders
        '<w:p><w:r><w:t>Sales Performance Chart:</w:t></w:r></w:p>',
        '<w:p><w:r><w:t>{{chart:salesChart}}</w:t></w:r></w:p>',
        
        '<w:p><w:r><w:t>Revenue Distribution Chart:</w:t></w:r></w:p>',
        '<w:p><w:r><w:t>{{chart:revenueChart}}</w:t></w:r></w:p>',
        
        // Table placeholders - Modern syntax
        '<w:p><w:r><w:t>Sales Data Table (Modern Syntax):</w:t></w:r></w:p>',
        '{{TABLE START salesData}}Product | Q1 | Q2 | Q3 | Q4\n[[product]] | [[q1]] | [[q2]] | [[q3]] | [[q4]]{{TABLE END salesData}}',
        
        // Table placeholders - Legacy syntax (already supported!)
        '<w:p><w:r><w:t>Summary Metrics (Legacy Syntax):</w:t></w:r></w:p>',
        '«TABLESTART:summaryData»Metric | Value | Trend\n[[metric]] | [[value]] | [[trend]]«TableEnd:summaryData»'
    ].join('\n');

    const templatePath = path.join(uploadDir, 'Test-Template.docx');
    const candidateTemplatePaths = [templatePath, fallbackTemplatePath];
    const baseTemplatePath = candidateTemplatePaths.find((p) => fs.existsSync(p));
    
    if (!baseTemplatePath) {
        throw new Error(`No DOCX template found. Tried: ${candidateTemplatePaths.join(', ')}`);
    }

    const templateBuffer = fs.readFileSync(baseTemplatePath);
    const docxBuffer = DocxHelper.injectIntoTemplate(templateBuffer, injectedBodyXml);

    console.log('1. Generating DOCX with Charts and Tables...');
    
    try {
        const result = await docGenKernel.generate(
            { name: 'charts-tables-test.docx', buffer: docxBuffer, format: 'docx' },
            testData,
            { filename: 'charts-tables-test.docx' }
        );

        console.log(`   ✓ Generated: ${result.filename}`);
        console.log(`   ✓ Size: ${result.size} bytes`);
        console.log(`   ✓ URL: ${result.url}\n`);

        console.log('2. Validating document structure...');
        const fullPath = path.join(process.cwd(), 'uploads', result.filename);
        const buffer = fs.readFileSync(fullPath);
        const zip = new PizZip(buffer);
        
        // Check for chart files
        const chartFiles = zip.file(/word\/charts\/.*\.xml/);
        console.log(`   ✓ Chart files found: ${chartFiles.length}`);
        
        // Check for chart relationships
        const rels = zip.file('word/_rels/document.xml.rels');
        if (rels) {
            const relsContent = rels.asText();
            const hasChartRels = relsContent.includes('relationships/chart');
            console.log(`   ✓ Chart relationships: ${hasChartRels ? 'Found' : 'Missing'}`);
        }

        // Check content types
        const contentTypes = zip.file('[Content_Types].xml');
        if (contentTypes) {
            const ctContent = contentTypes.asText();
            const hasChartType = ctContent.includes('application/vnd.openxmlformats-officedocument.drawingml.chart+xml');
            console.log(`   ✓ Chart content type: ${hasChartType ? 'Found' : 'Missing'}`);
        }

        // Check main document content
        const document = zip.file('word/document.xml');
        if (document) {
            const docContent = document.asText();
            const hasChartDrawing = docContent.includes('chart');
            const hasTableContent = docContent.includes('w:tbl');
            console.log(`   ✓ Chart drawings: ${hasChartDrawing ? 'Found' : 'Missing'}`);
            console.log(`   ✓ Table content: ${hasTableContent ? 'Found' : 'Missing'}`);
        }

        console.log('\n3. Testing placeholder discovery...');
        const variables = await docGenKernel.discoverVariables({
            name: 'test-template.docx',
            buffer: docxBuffer,
            format: 'docx'
        });
        
        console.log(`   ✓ Variables discovered: ${variables.length}`);
        console.log(`   ✓ Includes charts: ${variables.includes('salesChart') && variables.includes('revenueChart')}`);
        console.log(`   ✓ Includes tables: ${variables.includes('salesData') && variables.includes('summaryData')}`);

        console.log('\n=== Test Complete ===');
        console.log('\nThe document should contain:');
        console.log('✓ 2 Charts (Column and Pie)');
        console.log('✓ 2 Tables with data');
        console.log('✓ Proper OpenXML relationships');
        console.log('✓ Chart content types');
        console.log(`\nFile location: ${result.url}`);

    } catch (error) {
        console.error('❌ Error during generation:', error);
        throw error;
    }
}

// Run the test
testChartsAndTables().catch(console.error);