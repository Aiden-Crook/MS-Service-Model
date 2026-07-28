import { Job } from 'bullmq';
import { logger } from '../utils/logger';
import { EmailService } from '../services/email.service';
import { prisma } from '../lib/prisma';
import { ImageService } from '../services/image.service';
import { sanitizeCsvRecord } from '../utils/csv-sanitize';
import {
  EmailJobData,
  ImageProcessingJobData,
  WorkflowExecutionJobData,
  DataExportJobData,
} from './job.types';

const emailService = new EmailService();
const imageService = new ImageService();

export const processors = {
  email: async (job: Job<EmailJobData>) => {
    const { to, subject, html } = job.data;

    try {
      await emailService.sendImmediate(to, subject, html);
      logger.info('Email job completed', { jobId: job.id, to, subject });
    } catch (error) {
      logger.error('Email job failed', error, { jobId: job.id, to, subject });
      throw error;
    }
  },

  image: async (job: Job<ImageProcessingJobData>) => {
    const { buffer, originalName, mimeType, userId, tenantId, options } = job.data;

    try {
      const imageBuffer = Buffer.from(buffer, 'base64');
      const result = await imageService.processAndSaveImage(
        imageBuffer,
        originalName,
        mimeType,
        userId,
        tenantId,
        options
      );
      logger.info('Image processing job completed', {
        jobId: job.id,
        imageId: result.image.id,
        filename: result.image.filename
      });
      return result;
    } catch (error) {
      logger.error('Image processing job failed', error, {
        jobId: job.id,
        originalName,
        mimeType
      });
      throw error;
    }
  },

  workflow: async (job: Job<WorkflowExecutionJobData>) => {
    const { submissionId, eventType, eventContext, isTest, excludeWorkflowIds } = job.data;

    try {
      // Use dynamic import to avoid circular dependency
      const { workflowService } = await import('../services/workflow.service');

      // Memory optimization: Force garbage collection if available
      if (global.gc) {
        try {
          global.gc();
        } catch (e) {
          // Ignore
        }
      }

      const result = await workflowService.executeWorkflowsBySubmissionId(
        submissionId,
        eventType,
        eventContext,
        excludeWorkflowIds || [],
        isTest
      );

      logger.info('Workflow execution job completed', {
        jobId: job.id,
        submissionId,
        executed: result.executed
      });
      return result;
    } catch (error) {
      logger.error('Workflow execution job failed', error, {
        jobId: job.id,
        submissionId,
        eventType
      });
      throw error;
    }
  },

  dataExport: async (job: Job<DataExportJobData>) => {
    const { formId, format, tenantId, userId } = job.data;

    try {
      const submissions = await prisma.formSubmission.findMany({
        where: {
          formId,
          form: {
            tenantId,
          },
        },
        include: {
          form: true,
        },
      });

      let filename: string;
      let mimeType: string;
      let content: string;

      if (format === 'csv') {
        const { Parser } = await import('json2csv');
        const parser = new Parser();
        const csv = parser.parse(sanitizeCsvRecord(submissions));
        filename = `form-${formId}-export-${Date.now()}.csv`;
        mimeType = 'text/csv';
        content = csv;
      } else {
        const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib');
        const pdfDoc = await PDFDocument.create();
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
        let page = pdfDoc.addPage();
        let y = page.getHeight() - 50;

        const title = `Form Export - ${submissions[0]?.form?.title || 'Unknown'}`;
        page.drawText(title, {
          x: 50,
          y,
          size: 18,
          font,
          color: rgb(0, 0, 0),
        });
        y -= 40;

        submissions.forEach((submission, index) => {
          if (y < 50) {
            page = pdfDoc.addPage();
            y = page.getHeight() - 50;
          }

          const text = `Submission #${index + 1} - ${new Date(submission.submittedAt).toISOString()}`;
          page.drawText(text, {
            x: 50,
            y,
            size: 12,
            font,
            color: rgb(0, 0, 0),
          });
          y -= 20;
        });

        const pdfBytes = await pdfDoc.save();
        filename = `form-${formId}-export-${Date.now()}.pdf`;
        mimeType = 'application/pdf';
        content = Buffer.from(pdfBytes).toString('base64');
      }

      const { DocumentService } = await import('../services/document.service');
      const documentService = new DocumentService();
      const buffer = Buffer.from(content, 'base64');

      const document = await documentService.saveDocument(
        buffer,
        filename,
        mimeType,
        userId,
        tenantId
      );

      logger.info('Data export job completed', {
        jobId: job.id,
        formId,
        format,
        filename
      });
      return { url: document.url, filename };
    } catch (error) {
      logger.error('Data export job failed', error, {
        jobId: job.id,
        formId,
        format
      });
      throw error;
    }
  }
};

