import type { EmailMessage } from '../types';
import type { Locale } from '$lib/i18n/locales';
import { escapeHtml } from '../escape';

const FOOTER = 'SCHLEMMERai · Philipp Würfel · pwuerfel.dev@mailbox.org';

// Preventive control: the CURRENT address must confirm before any mail reaches
// the new one (Better Auth's sendChangeEmailConfirmation). A hijacked session
// alone can no longer move the account — the attacker would need this inbox.
export function renderChangeEmailConfirmation(
	user: { name?: string | null; email: string },
	newEmail: string,
	url: string,
	locale: Locale
): EmailMessage {
	const de = locale === 'de';
	const name = user.name ?? '';
	const subject = de
		? 'Bestätige die Änderung deiner E-Mail-Adresse'
		: 'Confirm your email change';
	const cta = de ? 'Änderung bestätigen' : 'Confirm change';
	const intro = de
		? `für dein SCHLEMMERai-Konto wurde eine Änderung der E-Mail-Adresse zu ${newEmail} angefordert. Bestätige die Änderung über diesen Link; danach erhält die neue Adresse einen eigenen Bestätigungslink:`
		: `a change of the email address on your SCHLEMMERai account to ${newEmail} was requested. Confirm the change via this link; the new address then receives its own verification link:`;
	const warn = de
		? 'Warst du das nicht? Dann ignoriere diese E-Mail und setze umgehend dein Passwort zurück.'
		: "Wasn't you? Ignore this email and reset your password immediately.";
	const fallback = de ? 'Falls der Button nicht funktioniert:' : "If the button doesn't work:";

	// name is free signup text and intro embeds newEmail — escape them (and the
	// URL, for attribute context) for the HTML part. The plain-text part is safe raw.
	const safeName = escapeHtml(name);
	const safeUrl = escapeHtml(url);

	const text = `${de ? 'Hallo' : 'Hi'} ${name},\n\n${intro}\n${url}\n\n${warn}\n\n— ${FOOTER}`;
	const html = `<!doctype html><html><body style="font-family:system-ui,sans-serif;color:#1a1a1a">
      <h2 style="margin:0 0 16px">SCHLEMMERai</h2>
      <p>${de ? 'Hallo' : 'Hi'} ${safeName},</p>
      <p>${escapeHtml(intro)}</p>
      <p><a href="${safeUrl}" style="display:inline-block;padding:12px 20px;background:#16a34a;color:#fff;border-radius:8px;text-decoration:none">${cta}</a></p>
      <p style="color:#555;font-size:14px">${fallback}<br><code>${safeUrl}</code></p>
      <p style="color:#b91c1c"><strong>${warn}</strong></p>
      <hr style="border:none;border-top:1px solid #eee;margin:24px 0">
      <p style="color:#888;font-size:12px">${FOOTER}</p>
    </body></html>`;

	return { to: user.email, subject, html, text };
}
