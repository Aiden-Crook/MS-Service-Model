import { docGenKernel } from './DocGenKernel';
import * as fs from 'fs';
import * as path from 'path';
import { DocxHelper } from './DocxHelper';

/**
 * DocGen Demo - Generates fresh samples of all supported formats.
 * This script demonstrates repeating sections, custom PDF layouts, and Handlebars templates.
 */
async function generateNewSamples() {
    // Ensure uploads directory exists in the root
    const rootDir = path.join(__dirname, '../../../../../');
    const uploadDir = path.join(rootDir, 'uploads');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

    console.log(`[Demo] Working directory: ${process.cwd()}`);
    console.log(`[Demo] Target upload directory: ${uploadDir}`);

    const logoBase64 = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAyADIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZnaGlqc3R1dnd4eXqGhcSlrCw8i7v19uL3+n6+w8zKzs7R1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigD/2Q==';

  const invoiceData = {
      invoiceNumber: 'INV-2026-999',
      customerName: 'Future Tech Solutions',
      date: new Date().toLocaleDateString(),
      currency: '$',
      items: [
          { description: 'Kernel Development', qty: 40, price: 200, subtotal: 8000 },
          { description: 'PDF Layout Engine', qty: 1, price: 5000, subtotal: 5000 },
          { description: 'DOCX Loop Support', qty: 1, price: 3000, subtotal: 3000 }
      ],
      total: 16000,
      signature: logoBase64 // JPEG Base64
  };

  // --- 1. DOCX Generation (Repeating Sections + Image) ---
  const injectedBodyXml = [
      '<w:p><w:r><w:t>DOCX INVOICE TEMPLATE</w:t></w:r></w:p>',
      '<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Customer:</w:t></w:r><w:r><w:t> {{customerName}}</w:t></w:r></w:p>',
      '<w:p><w:r><w:rPr><w:i/></w:rPr><w:t>Invoice #:</w:t></w:r><w:r><w:t> {{invoiceNumber}}</w:t></w:r></w:p>',
      '<w:p><w:r><w:t>---</w:t></w:r></w:p>',
      '{#items}',
      '<w:p><w:r><w:t>• {{description}} ({{qty}} x {{price}}) = {{currency}}{{subtotal}}</w:t></w:r></w:p>',
      '{/items}',
      '<w:p><w:r><w:t>---</w:t></w:r></w:p>',
      '<w:p><w:r><w:t>TOTAL: {{currency}}{{total}}</w:t></w:r></w:p>',
      '<w:p/>',
      '<w:p><w:r><w:t>Authorized Signature:</w:t></w:r></w:p>',
      '<w:p><w:r><w:t>{{%signature}}</w:t></w:r></w:p>',
  ].join('');

    const templatePath = path.join(uploadDir, 'Invoice-Template.docx');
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
    const invoiceFallbackTemplatePath = path.join(uploadDir, 'Invoice-With-Loops.docx');
    const candidateTemplatePaths = [templatePath, invoiceFallbackTemplatePath, fallbackTemplatePath];
    const baseTemplatePath = candidateTemplatePaths.find((p) => fs.existsSync(p));
    if (!baseTemplatePath) {
        throw new Error(`No DOCX template found. Tried: ${candidateTemplatePaths.join(', ')}`);
    }

    const templateBuffer = fs.readFileSync(baseTemplatePath);
    const docxBuffer = DocxHelper.injectIntoTemplate(templateBuffer, injectedBodyXml);

    fs.writeFileSync(path.join(uploadDir, 'invoice-template-docx.xml'), injectedBodyXml);

    console.log('[Demo] Generating DOCX Invoice...');
    const docxResult = await docGenKernel.generate(
        { name: 'Invoice-With-Loops.docx', buffer: docxBuffer, format: 'docx' },
        invoiceData,
        { filename: 'Invoice-With-Loops.docx' }
    );

    // --- 2. PDF Generation (Custom Layout Engine) ---
    console.log('[Demo] Generating PDF Invoice...');
    const pdfResult = await docGenKernel.generate(
        { name: 'Invoice-Custom-Kernel.pdf', buffer: Buffer.from([]), format: 'pdf' },
        invoiceData,
        { filename: 'Invoice-Custom-Kernel.pdf' }
    );

    // --- 3. Aspose Generation (Optional/Professional) ---
    try {
        console.log('[Demo] Attempting Aspose Generation...');
        const asposeResult = await docGenKernel.generate(
            { name: 'Invoice-Aspose.pdf', buffer: docxBuffer, format: 'pdf' },
            invoiceData,
            { filename: 'Invoice-Aspose.pdf', engine: 'aspose' }
        );
        console.log(`3. Aspose Output:  ${asposeResult.url}`);
    } catch (e) {
        console.log('[Demo] Aspose not available (likely missing library). Skipping.');
    }

    // --- 4. HTML Generation (Handlebars) ---
    const htmlTemplate = `
<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #333; }
        .invoice-box { max-width: 800px; margin: auto; border: 1px solid #eee; padding: 30px; }
        table { width: 100%; line-height: inherit; text-align: left; border-collapse: collapse; }
        table th { background: #f9f9f9; border-bottom: 1px solid #ddd; padding: 10px; }
        table td { padding: 10px; border-bottom: 1px solid #eee; }
        .total { margin-top: 30px; text-align: right; font-size: 20px; font-weight: bold; }
    </style>
</head>
<body>
    <div class="invoice-box">
        <h1>Invoice {{invoiceNumber}}</h1>
        <p><strong>Date:</strong> {{date}}</p>
        <p><strong>Bill To:</strong> {{customerName}}</p>
        
        <table>
            <thead>
                <tr>
                    <th>Description</th>
                    <th>Quantity</th>
                    <th>Price</th>
                    <th>Subtotal</th>
                </tr>
            </thead>
            <tbody>
                {{#each items}}
                <tr>
                    <td>{{description}}</td>
                    <td>{{qty}}</td>
                    <td>{{../currency}}{{price}}</td>
                    <td>{{../currency}}{{subtotal}}</td>
                </tr>
                {{/each}}
            </tbody>
        </table>
        
        <div class="total">
            Total: {{currency}}{{total}}
        </div>
    </div>
</body>
</html>`.trim();

    fs.writeFileSync(path.join(uploadDir, 'invoice-template-html.html'), htmlTemplate);

    console.log('[Demo] Generating HTML Invoice...');
    const htmlResult = await docGenKernel.generate(
        { name: 'Invoice-Receipt.html', buffer: Buffer.from(htmlTemplate), format: 'html' },
        invoiceData,
        { filename: 'Invoice-Receipt.html' }
    );

    console.log('\n--- All New Samples Created ---');
    console.log(`1. DOCX Output:   ${docxResult.url}`);
    console.log(`2. PDF Output:    ${pdfResult.url}`);
    console.log(`3. HTML Output:   ${htmlResult.url}`);
    console.log(`\nTemplates are visible in the /uploads folder as well.`);
}

// Allow running directly
if (require.main === module) {
    generateNewSamples().catch(console.error);
}

export { generateNewSamples };
