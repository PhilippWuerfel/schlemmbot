import type { Mailer } from '../types';

export const consoleMailer: Mailer = {
  async send({ to, subject, text }) {
    console.log(`\n📧 [console mailer]\n  To: ${to}\n  Subject: ${subject}\n${text}\n`);
  }
};
