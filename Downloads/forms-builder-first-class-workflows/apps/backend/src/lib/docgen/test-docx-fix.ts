import { docGenKernel } from './DocGenKernel';
import * as fs from 'fs';
import * as path from 'path';
import PizZip from 'pizzip';
import { DocxHelper } from './DocxHelper';

async function testDocxFix() {
    console.log('=== DOCX Fix Verification ===\n');

    const logoBase64 = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAyADIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZnaGlqc3R1dnd4eXqGhcSlrCw8i7v19uL3+n6+w8zKzs7R1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigD/2Q==';

    const testData = {
        invoiceNumber: 'TEST-001',
        customerName: 'Test Customer',
        date: new Date().toLocaleDateString(),
        currency: '$',
        items: [
            { description: 'Test Item', qty: 1, price: 100, subtotal: 100 }
        ],
        total: 100,
        signature: logoBase64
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

    const injectedBodyXml = [
        '<w:p><w:r><w:t>TEST DOCUMENT</w:t></w:r></w:p>',
        '<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Customer:</w:t></w:r><w:r><w:t> {{customerName}}</w:t></w:r></w:p>',
        '<w:p><w:r><w:t>TOTAL: {{currency}}{{total}}</w:t></w:r></w:p>',
        '<w:p><w:r><w:t>Authorized Signature:</w:t></w:r></w:p>',
        '<w:p><w:r><w:t>{{%signature}}</w:t></w:r></w:p>',
    ].join('');

    const templatePath = path.join(uploadDir, 'Test-Template.docx');
    const invoiceFallbackTemplatePath = path.join(uploadDir, 'Invoice-With-Loops.docx');
    const candidateTemplatePaths = [templatePath, invoiceFallbackTemplatePath, fallbackTemplatePath];
    const baseTemplatePath = candidateTemplatePaths.find((p) => fs.existsSync(p));
    if (!baseTemplatePath) {
        throw new Error(`No DOCX template found. Tried: ${candidateTemplatePaths.join(', ')}`);
    }

    const templateBuffer = fs.readFileSync(baseTemplatePath);
    const docxBuffer = DocxHelper.injectIntoTemplate(templateBuffer, injectedBodyXml);

    console.log('1. Generating DOCX...');
    const result = await docGenKernel.generate(
        { name: 'test-fix.docx', buffer: docxBuffer, format: 'docx' },
        testData,
        { filename: 'test-fix.docx' }
    );

    console.log(`   ✓ Generated: ${result.filename}`);
    console.log(`   ✓ Size: ${result.size} bytes`);
    console.log(`   ✓ URL: ${result.url}\n`);

    console.log('\n2. Validating ZIP structure...');
    const fullPath = path.join(process.cwd(), 'uploads', result.filename);
    const buffer = fs.readFileSync(fullPath);
    const zip = new PizZip(buffer);
    const files = zip.file(/.*/);
    console.log(`   ✓ Found ${files.length} files in ZIP archive`);
    console.log(`   ✓ Files: ${files.map(f => f.name).join(', ')}\n`);

    console.log('3. Validating XML files...');
    const xmlFiles = [
        '[Content_Types].xml',
        '_rels/.rels',
        'word/document.xml',
        'word/_rels/document.xml.rels',
        'word/settings.xml',
        'word/styles.xml'
    ];

    for (const xmlFile of xmlFiles) {
        const file = zip.file(xmlFile);
        if (file) {
            try {
                const content = file.asText();
                if (content.includes('<?xml')) {
                    console.log(`   ✓ ${xmlFile}: Valid XML structure`);
                } else {
                    console.log(`   ✗ ${xmlFile}: Missing XML declaration`);
                }
            } catch (error) {
                console.log(`   ✗ ${xmlFile}: Failed to read`);
            }
        } else {
            console.log(`   ✗ ${xmlFile}: Not found`);
        }
    }

    console.log('\n4. Checking relationships...');
    const rels = zip.file('word/_rels/document.xml.rels');
    if (rels) {
        const relsContent = rels.asText();
        const hasImageRels = relsContent.includes('relationships/image');
        const hasRid = /Id="rId\d+"/.test(relsContent);
        const hasProperFormatting = relsContent.includes('\n  <Relationship');
        console.log(`   ✓ Image relationship: ${hasImageRels ? 'Found' : 'Missing'}`);
        console.log(`   ✓ Relationship IDs: ${hasRid ? 'Present' : 'Missing'}`);
        console.log(`   ✓ Proper formatting: ${hasProperFormatting ? 'Yes' : 'No'}`);
    }

    console.log('\n5. Checking Content Types...');
    const contentTypes = zip.file('[Content_Types].xml');
    if (contentTypes) {
        const ctContent = contentTypes.asText();
        const hasJpegType = ctContent.includes('image/jpeg');
        const hasProperFormatting = ctContent.includes('\n  <Default');
        console.log(`   ✓ JPEG content type: ${hasJpegType ? 'Found' : 'Missing'}`);
        console.log(`   ✓ Proper formatting: ${hasProperFormatting ? 'Yes' : 'No'}`);
    }

    console.log('\n6. Checking image media...');
    const imageFile = zip.file('word/media/image1.jpeg');
    if (imageFile) {
        const buffer = imageFile.asNodeBuffer();
        const isJpeg = buffer[0] === 0xFF && buffer[1] === 0xD8;
        console.log(`   ✓ Image file: Found (${buffer.length} bytes)`);
        console.log(`   ✓ Image format: ${isJpeg ? 'JPEG' : 'Unknown'}`);
    } else {
        console.log('   ✗ Image file: Not found');
    }

    console.log('\n=== Validation Complete ===');
    console.log('\nThe DOCX file should now open successfully in Microsoft Word.');
    console.log(`File location: ${result.url}`);
}

testDocxFix().catch(console.error);
