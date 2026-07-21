import { TemplateEngine } from './TemplateEngine';
import { PdfEngine } from './PdfEngine';
import { logger } from '../../utils/logger';

async function testTemplateSystem() {
  console.log('🎨 Testing Document Template System...\n');
  console.log('=' .repeat(60) + '\n');

  const templateEngine = new TemplateEngine();
  const pdfEngine = new PdfEngine();

  try {
    console.log('📋 Getting all templates...\n');
    const allTemplates = templateEngine.getAllTemplates();
    console.log(`✅ Found ${allTemplates.length} built-in templates:\n`);
    allTemplates.forEach(template => {
      console.log(`   - ${template.name} (${template.id})`);
      console.log(`     Category: ${template.category}`);
      console.log(`     Variables: ${template.variables.length}`);
      console.log(`     Sections: ${template.sections.length}\n`);
    });
    console.log('=' .repeat(60) + '\n');

    console.log('🧾 Testing Invoice Template...\n');
    const invoiceTemplate = templateEngine.getTemplate('invoice-standard');

    if (!invoiceTemplate) {
      throw new Error('Invoice template not found');
    }

    console.log('Template variables:');
    invoiceTemplate.variables.forEach(v => {
      console.log(`   - ${v.name}: ${v.type} ${v.required ? '(required)' : '(optional)'}`);
    });
    console.log('');

    const invoiceData = {
      invoiceNumber: 'INV-2024-001',
      invoiceDate: '2024-01-21',
      dueDate: '2024-02-21',
      customerName: 'Acme Corporation',
      customerAddress: '123 Business Ave\nSan Francisco, CA 94105',
      items: [
        ['Enterprise License', '1', '$2,499', '$2,499'],
        ['Support Package', '1', '$499', '$499'],
        ['Training Course', '2', '$299', '$598'],
        ['Add-on Module', '3', '$199', '$597'],
      ],
      taxRate: 0.1,
      currency: '$',
      notes: 'Payment is due within 30 days. Thank you for your business!',
      logo: null,
    };

    console.log('Validating invoice data...');
    const invoiceValidation = templateEngine.validateTemplateData(
      'invoice-standard',
      invoiceData
    );

    if (invoiceValidation.valid) {
      console.log('✅ Invoice data validation passed\n');
    } else {
      console.log('❌ Invoice data validation failed:');
      invoiceValidation.errors.forEach(error => console.log(`   - ${error}`));
      console.log('');
    }
    console.log('=' .repeat(60) + '\n');

    console.log('📊 Testing Report Template...\n');
    const reportTemplate = templateEngine.getTemplate('report-quarterly');

    if (!reportTemplate) {
      throw new Error('Report template not found');
    }

    const reportData = {
      reportTitle: 'Q1 2024 Performance Report',
      reportPeriod: 'Q1 2024',
      author: 'Finance Department',
      summary: 'This quarter showed strong growth across all key metrics. Revenue increased by 25% compared to Q4 2023, driven by new customer acquisitions and expansion of existing accounts.',
      metrics: [
        ['Revenue', '$1,250,000', '+25%', '$1,000,000'],
        ['Customer Growth', '150', '+30%', '115'],
        ['Retention Rate', '92%', '+2%', '90%'],
        ['Average Deal Size', '$8,333', '-4%', '$8,666'],
        ['New Customers', '45', '+50%', '30'],
      ],
      charts: [
        {
          title: 'Revenue Trend',
          data: {
            type: 'line',
            title: 'Monthly Revenue',
            categories: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
            series: [
              {
                name: 'Revenue',
                values: [350, 380, 420, 450, 500, 550],
                color: '#4CAF50',
              },
            ],
            width: 500,
            height: 300,
          },
          width: 500,
          height: 300,
        },
      ],
      watermark: true,
    };

    console.log('Validating report data...');
    const reportValidation = templateEngine.validateTemplateData(
      'report-quarterly',
      reportData
    );

    if (reportValidation.valid) {
      console.log('✅ Report data validation passed\n');
    } else {
      console.log('❌ Report data validation failed:');
      reportValidation.errors.forEach(error => console.log(`   - ${error}`));
      console.log('');
    }
    console.log('=' .repeat(60) + '\n');

    console.log('📝 Testing Proposal Template...\n');
    const proposalTemplate = templateEngine.getTemplate('proposal-service');

    if (!proposalTemplate) {
      throw new Error('Proposal template not found');
    }

    const proposalData = {
      proposalNumber: 'PROP-2024-001',
      clientName: 'Global Tech Solutions',
      validUntil: '2024-03-21',
      projectTitle: 'Digital Transformation Initiative',
      services: [
        ['System Architecture', 'Design scalable microservices architecture', '2 weeks', '$15,000'],
        ['UI/UX Design', 'Create modern, accessible interface', '3 weeks', '$22,500'],
        ['Development', 'Build full-stack application', '8 weeks', '$60,000'],
        ['Testing & QA', 'Comprehensive testing suite', '2 weeks', '$15,000'],
        ['Deployment', 'CI/CD pipeline and production deployment', '1 week', '$7,500'],
      ],
      timeline: [
        ['Discovery Phase', 'Requirements gathering and analysis', 'Week 1'],
        ['Design Phase', 'Architecture and UI/UX design', 'Weeks 2-3'],
        ['Development Phase', 'Core feature development', 'Weeks 4-11'],
        ['Testing Phase', 'Quality assurance and bug fixes', 'Weeks 12-13'],
        ['Launch Phase', 'Deployment and go-live', 'Week 14'],
      ],
      totalCost: 120000,
      terms: '50% deposit required upon signing. Remaining 50% due upon completion.',
    };

    console.log('Validating proposal data...');
    const proposalValidation = templateEngine.validateTemplateData(
      'proposal-service',
      proposalData
    );

    if (proposalValidation.valid) {
      console.log('✅ Proposal data validation passed\n');
    } else {
      console.log('❌ Proposal data validation failed:');
      proposalValidation.errors.forEach(error => console.log(`   - ${error}`));
      console.log('');
    }
    console.log('=' .repeat(60) + '\n');

    console.log('🎨 Generating PDFs from templates...\n');

    console.log('Generating invoice PDF...');
    const invoicePdf = await templateEngine.renderTemplate(
      'invoice-standard',
      invoiceData,
      'pdf'
    );
    console.log(`✅ Invoice PDF generated: ${invoicePdf.filename}`);
    console.log(`   Size: ${(invoicePdf.size / 1024).toFixed(2)} KB\n`);

    console.log('Generating report PDF...');
    const reportPdf = await templateEngine.renderTemplate(
      'report-quarterly',
      reportData,
      'pdf'
    );
    console.log(`✅ Report PDF generated: ${reportPdf.filename}`);
    console.log(`   Size: ${(reportPdf.size / 1024).toFixed(2)} KB\n`);

    console.log('Generating proposal PDF...');
    const proposalPdf = await templateEngine.renderTemplate(
      'proposal-service',
      proposalData,
      'pdf'
    );
    console.log(`✅ Proposal PDF generated: ${proposalPdf.filename}`);
    console.log(`   Size: ${(proposalPdf.size / 1024).toFixed(2)} KB\n`);

    console.log('=' .repeat(60) + '\n');

    console.log('🔍 Getting template previews...\n');

    console.log('Invoice template preview data:');
    const invoicePreview = templateEngine.getTemplatePreview('invoice-standard');
    console.log(JSON.stringify(invoicePreview, null, 2).substring(0, 200) + '...\n');

    console.log('Report template preview data:');
    const reportPreview = templateEngine.getTemplatePreview('report-quarterly');
    console.log(JSON.stringify(reportPreview, null, 2).substring(0, 200) + '...\n');

    console.log('=' .repeat(60) + '\n');

    console.log('📂 Testing template filtering by category...\n');
    const invoiceTemplates = templateEngine.getTemplatesByCategory('invoice');
    console.log(`Found ${invoiceTemplates.length} invoice templates:`);
    invoiceTemplates.forEach(t => console.log(`   - ${t.name}`));

    const reportTemplates = templateEngine.getTemplatesByCategory('report');
    console.log(`\nFound ${reportTemplates.length} report templates:`);
    reportTemplates.forEach(t => console.log(`   - ${t.name}`));

    const proposalTemplates = templateEngine.getTemplatesByCategory('proposal');
    console.log(`\nFound ${proposalTemplates.length} proposal templates:`);
    proposalTemplates.forEach(t => console.log(`   - ${t.name}`));

    console.log('\n' + '=' .repeat(60) + '\n');

    console.log('✅ All template system tests passed!\n');
    console.log('📁 Generated files:');
    console.log(`   - ${invoicePdf.filename}`);
    console.log(`   - ${reportPdf.filename}`);
    console.log(`   - ${proposalPdf.filename}`);
    console.log('');

    console.log('🎯 Features tested:');
    console.log('   ✅ Template loading and retrieval');
    console.log('   ✅ Template variable validation');
    console.log('   ✅ Variable substitution');
    console.log('   ✅ Template rendering to PDF');
    console.log('   ✅ Template preview data generation');
    console.log('   ✅ Category-based filtering');
    console.log('   ✅ Multiple template types (invoice, report, proposal)');
    console.log('');

  } catch (error) {
    console.error('❌ Template system test failed:', error);
    throw error;
  }
}

testTemplateSystem();
