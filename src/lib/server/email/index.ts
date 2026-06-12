import type { Mailer } from './types';
import { consoleMailer } from './transports/console';
import { smtpMailer } from './transports/smtp';

const smtpConfigured = Boolean(process.env['SMTP_HOST']);

// Fail fast at boot: in production a missing SMTP_HOST would otherwise silently
// dump single-use verification links into the server log instead of sending them.
if (!smtpConfigured && process.env['NODE_ENV'] === 'production') {
	throw new Error('SMTP_HOST is not set — transactional email is required in production (ADR 0010).');
}

export const mailer: Mailer = smtpConfigured ? smtpMailer : consoleMailer;
