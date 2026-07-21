import * as nodemailer from 'nodemailer';
import { logger } from '../utils/logger';
import { emailQueue } from '../lib/queue';
import { type EmailJobData } from '../jobs/job.types';

export class EmailService {
  private transporter: nodemailer.Transporter;
  private fromEmail: string;

  constructor() {
    this.fromEmail = process.env.SMTP_FROM || 'noreply@example.com';

    if (process.env.SMTP_HOST) {
      this.transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
    } else {
      // Mock transporter for development/testing without SMTP
      this.transporter = nodemailer.createTransport({
        jsonTransport: true,
      });
    }
  }

  /**
   * Adds an email to the processing queue
   */
  async sendEmail(to: string, subject: string, html: string): Promise<void> {
    try {
      await emailQueue.add('send-email', {
        to,
        subject,
        html,
      });
      logger.info(`Email queued for ${to}`);
    } catch (error) {
      logger.error(`Failed to queue email for ${to}:`, error);
      throw error;
    }
  }

  /**
   * Actually sends the email (called by Worker)
   */
  async sendImmediate(to: string, subject: string, html: string): Promise<void> {
    try {
      const info = await this.transporter.sendMail({
        from: this.fromEmail,
        to,
        subject,
        html,
      });

      if (process.env.SMTP_HOST) {
        logger.info(`Email sent to ${to}: ${info.messageId}`);
      } else {
        logger.info(`[MOCK EMAIL] To: ${to}, Subject: ${subject}, Content: ${html}`);
      }
    } catch (error) {
      logger.error(`Failed to send email to ${to}:`, error);
      throw error;
    }
  }

  async sendMagicLink(to: string, formTitle: string, magicLink: string): Promise<void> {
    const subject = `Resume your form: ${formTitle}`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Resume your form progress</h2>
        <p>You have saved your progress for the form <strong>${formTitle}</strong>.</p>
        <p>Click the button below to resume where you left off:</p>
        <a href="${magicLink}" style="display: inline-block; background-color: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; margin: 20px 0;">Resume Form</a>
        <p>Or copy and paste this link into your browser:</p>
        <p><a href="${magicLink}">${magicLink}</a></p>
        <p>This link will expire in 30 days.</p>
      </div>
    `;
    await this.sendEmail(to, subject, html);
  }
}

export const emailService = new EmailService();
