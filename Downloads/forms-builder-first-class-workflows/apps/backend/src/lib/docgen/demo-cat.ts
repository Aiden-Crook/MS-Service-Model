import { docGenKernel } from './DocGenKernel';
import * as fs from 'fs';
import * as path from 'path';
import { DocxHelper } from './DocxHelper';

/**
 * Cat Demo - Generates a document with the provided cat image.
 */
async function generateCatDocument() {
    // Ensure uploads directory exists in the root
    const rootDir = path.join(__dirname, '../../../../../');
    const uploadDir = path.join(rootDir, 'uploads');
    
    // Also ensure the backend uploads directory exists for file saving
    const backendUploadDir = path.join(__dirname, '../../uploads');
    if (!fs.existsSync(backendUploadDir)) fs.mkdirSync(backendUploadDir, { recursive: true });
    const catImagePath = path.join(uploadDir, 'pngtree-isolated-cat-on-white-background-png-image_7094927.png');

    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

    console.log(`[Demo] Working directory: ${process.cwd()}`);
    console.log(`[Demo] Reading cat image from: ${catImagePath}`);

    if (!fs.existsSync(catImagePath)) {
        console.error(`[Error] Cat image not found at ${catImagePath}`);
        return;
    }

    const catImageBuffer = fs.readFileSync(catImagePath);
    const catImageBase64 = catImageBuffer.toString('base64');

    const data = {
        title: 'The Cat Document',
        description: 'This document features a very cute cat provided by the user.',
        catImage: catImageBase64
    };

    const templatePath = path.join(uploadDir, 'Cat-Template.docx');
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

    const injectedBlock = [
        '<w:p><w:r><w:t>{{title}}</w:t></w:r></w:p>',
        '<w:p><w:r><w:t>{{description}}</w:t></w:r></w:p>',
        '<w:p><w:r><w:t>Here is the cat:</w:t></w:r></w:p>',
        '<w:p><w:r><w:t>{{%catImage}}</w:t></w:r></w:p>',
    ].join('');

    const docxBuffer = DocxHelper.injectIntoTemplate(templateBuffer, injectedBlock);

    console.log('[Demo] Generating Cat DOCX...');
    const docxResult = await docGenKernel.generate(
        { name: 'Cat-Document.docx', buffer: docxBuffer, format: 'docx' },
        data,
        { filename: 'Cat-Document.docx' }
    );

    console.log(`[Success] generated: ${docxResult.filename}`);
    console.log(`[Location] ${path.join(uploadDir, docxResult.filename)}`);
}

generateCatDocument().catch(console.error);
