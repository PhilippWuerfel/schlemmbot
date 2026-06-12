import type { EmailMessage } from '../types';
import type { Locale } from '$lib/i18n/locales';
import { escapeHtml } from '../escape';

const FOOTER = 'SCHLEMMERai · Philipp Würfel · pwuerfel.dev@mailbox.org';

// Detective control: alert the CURRENT address that a change to newEmail was
// requested. No action link — the change is completed by verifying the new
// address. If this wasn't the owner, it tells them to lock the account down.
export function renderEmailChangeAlert(
	user: { name?: string | null; email: string },
	newEmail: string,
	locale: Locale
): EmailMessage {
	const de = locale === 'de';
	const name = user.name ?? '';
	const subject = de
		? 'Sicherheitshinweis: E-Mail-Änderung angefordert'
		: 'Security notice: email change requested';
	const intro = de
		? `für dein SCHLEMMERai-Konto wurde eine Änderung der E-Mail-Adresse zu ${newEmail} angefordert. Die Änderung wird erst wirksam, sobald die neue Adresse bestätigt wurde.`
		: `a change of the email address on your SCHLEMMERai account to ${newEmail} was requested. The change only takes effect once the new address has been confirmed.`;
	const warn = de
		? 'Warst du das nicht? Dann melde dich umgehend an und ändere dein Passwort, und kontaktiere uns über die unten stehende Adresse.'
		: "Wasn't you? Sign in and change your password immediately, then contact us at the address below.";

	// name is free signup text and intro embeds newEmail — escape both for the
	// HTML part. The plain-text part is safe raw.
	const text = `${de ? 'Hallo' : 'Hi'} ${name},\n\n${intro}\n\n${warn}\n\n— ${FOOTER}`;
	const html = `<!doctype html><html><body style="font-family:system-ui,sans-serif;color:#1a1a1a">
      <h2 style="margin:0 0 16px">SCHLEMMERai</h2>
      <p>${de ? 'Hallo' : 'Hi'} ${escapeHtml(name)},</p>
      <p>${escapeHtml(intro)}</p>
      <p style="color:#b91c1c"><strong>${warn}</strong></p>
      <hr style="border:none;border-top:1px solid #eee;margin:24px 0">
      <p style="color:#888;font-size:12px">${FOOTER}</p>
    </body></html>`;

	return { to: user.email, subject, html, text };
}
