import type { EmailMessage } from '../types';
import type { Locale } from '$lib/i18n/locales';
import { escapeHtml } from '../escape';

const FOOTER = 'SCHLEMMERai · Philipp Würfel · pwuerfel.dev@mailbox.org';

export function renderVerificationEmail(
	user: { name?: string | null; email: string },
	url: string,
	locale: Locale
): EmailMessage {
	const de = locale === 'de';
	const name = user.name ?? '';
	const subject = de ? 'Bestätige deine E-Mail-Adresse' : 'Confirm your email address';
	const cta = de ? 'E-Mail bestätigen' : 'Verify email';
	const intro = de
		? 'bitte bestätige deine E-Mail-Adresse über diesen Link (24 Stunden gültig):'
		: 'please confirm your email address via this link (valid for 24 hours):';
	const fallback = de ? 'Falls der Button nicht funktioniert:' : "If the button doesn't work:";

	// name is free text from the signup form — escape it (and the URL, for
	// attribute context) before it lands in HTML. The plain-text part is safe raw.
	const safeName = escapeHtml(name);
	const safeUrl = escapeHtml(url);

	const text = `${de ? 'Hallo' : 'Hi'} ${name},\n\n${intro}\n${url}\n\n— ${FOOTER}`;
	const html = `<!doctype html><html><body style="font-family:system-ui,sans-serif;color:#1a1a1a">
      <h2 style="margin:0 0 16px">SCHLEMMERai</h2>
      <p>${de ? 'Hallo' : 'Hi'} ${safeName},</p>
      <p>${intro}</p>
      <p><a href="${safeUrl}" style="display:inline-block;padding:12px 20px;background:#16a34a;color:#fff;border-radius:8px;text-decoration:none">${cta}</a></p>
      <p style="color:#555;font-size:14px">${fallback}<br><code>${safeUrl}</code></p>
      <hr style="border:none;border-top:1px solid #eee;margin:24px 0">
      <p style="color:#888;font-size:12px">${FOOTER}</p>
    </body></html>`;

	return { to: user.email, subject, html, text };
}
