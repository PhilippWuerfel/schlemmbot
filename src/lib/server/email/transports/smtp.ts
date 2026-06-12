import nodemailer from 'nodemailer';
import type { Mailer } from '../types';

const port = Number(process.env['SMTP_PORT'] ?? 587);

const transporter = nodemailer.createTransport({
  host: process.env['SMTP_HOST'],
  port,
  secure: port === 465,
  // On 587, refuse to fall back to plaintext if a MITM strips the STARTTLS
  // capability — otherwise the SMTP credentials would go over the wire in clear.
  requireTLS: port !== 465,
  auth: {
    user: process.env['SMTP_USER'],
    pass: process.env['SMTP_PASS']
  }
});

export const smtpMailer: Mailer = {
  async send({ to, subject, html, text }) {
    await transporter.sendMail({ from: process.env['EMAIL_FROM'], to, subject, html, text });
  }
};
