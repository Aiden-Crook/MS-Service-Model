import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/AppError';
import { emailService } from '../services/email.service';

const CONTACT_RECIPIENT = process.env.CONTACT_FORM_RECIPIENT || 'hello@bd-s.com.au';

const escapeHtml = (value: string) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export class ContactController {
  /**
   * Public marketing-site "Get In Touch" form submission - no auth required.
   */
  async submit(req: Request, res: Response, next: NextFunction) {
    try {
      const { name, email, subject, message } = req.body;

      if (!name || !email || !subject || !message) {
        return next(new AppError('Name, email, subject and message are all required', 400));
      }
      if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return next(new AppError('Invalid email address', 400));
      }

      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>New contact form submission</h2>
          <p><strong>Name:</strong> ${escapeHtml(name)}</p>
          <p><strong>Email:</strong> ${escapeHtml(email)}</p>
          <p><strong>Subject:</strong> ${escapeHtml(subject)}</p>
          <p><strong>Message:</strong></p>
          <p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>
        </div>
      `;

      await emailService.sendEmail(CONTACT_RECIPIENT, `Contact form: ${subject}`, html);

      res.status(200).json({ status: 'success', message: 'Message sent' });
    } catch (error) {
      next(error);
    }
  }
}
