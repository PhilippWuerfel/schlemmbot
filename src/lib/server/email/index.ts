import type { Mailer } from './types';
import { consoleMailer } from './transports/console';
import { smtpMailer } from './transports/smtp';

export const mailer: Mailer = process.env['SMTP_HOST'] ? smtpMailer : consoleMailer;
