import { operator } from './operator';
import type { Section } from './types';

export interface PrivacyDoc {
	title: string;
	sections: Section[];
	updated: string;
}

export const privacy: { de: PrivacyDoc; en: PrivacyDoc } = {
	de: {
		title: 'Datenschutzerkl\u00e4rung',
		updated: 'Stand: Juni 2026',
		sections: [
			{
				heading: '1. Verantwortlicher',
				body: [
					operator.name,
					operator.street,
					operator.city,
					operator.country,
					`E-Mail: ${operator.email}`
				]
			},
			{
				heading: '2. Konto und Registrierung',
				body: [
					'Bei der Registrierung speichern wir: E-Mail-Adresse, Name und ein gehashtes Passwort (Better Auth). Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO (Vertragserf\u00fcllung).'
				]
			},
			{
				heading: '3. Sitzungsdaten',
				body: [
					'Pro Sitzung werden IP-Adresse und User-Agent zu Authentifizierungs- und Sicherheitszwecken gespeichert (Better-Auth-Session-Modell). Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an Sicherheit).'
				]
			},
			{
				heading: '4. Einstellungen einschlie\u00dflich Allergien',
				body: [
					'Wir speichern Ern\u00e4hrungsvorlieben, Allergien (Art. 9 Gesundheitsdaten), Haushaltsgr\u00f6\u00dfe, Zeitbudget und Spracheinstellung. Rechtsgrundlage: Art. 9 Abs. 2 lit. a DSGVO (ausdr\u00fcckliche Einwilligung) sowie Art. 6 Abs. 1 lit. b DSGVO. Die Daten werden verwendet, um Rezeptvorschl\u00e4ge zu personalisieren.'
				]
			},
			{
				heading: '5. Nutzerinhalte',
				body: [
					'Rezepte, Vorratseintr\u00e4ge und Rezept-Chat-Nachrichten werden in unserer Postgres-Datenbank gespeichert und mit dem Konto gel\u00f6scht.'
				]
			},
			{
				heading: '6. KI-Rezepterstellung (Anthropic / Claude)',
				body: [
					'Wenn die Rezepterstellung oder der Chat genutzt wird, \u00fcbermitteln wir Vorratsdaten, Ern\u00e4hrungsvorlieben, Allergien, Prompts und Gespr\u00e4chsinhalte an Anthropic (ein US-Auftragsverarbeiter). Es gelten die EU-Standardvertragsklauseln.',
					['Anthropic-Datenschutzerkl\u00e4rung: ', { text: 'anthropic.com/privacy', href: 'https://www.anthropic.com/privacy' }],
					['Ohne gesetzten ', { code: 'ANTHROPIC_API_KEY' }, ' l\u00e4uft die App offline und sendet keine Daten an Anthropic.']
				]
			},
			{
				heading: '7. Cookies und Speicherung',
				body: [
					['Wir verwenden zwei technisch notwendige Cookies: ein Session-Cookie (Better Auth, Authentifizierung) und ein ', { code: 'locale' }, '-Cookie (ca. 1 Jahr, Spracheinstellung). Beide sind f\u00fcr den Betrieb der App erforderlich, daher ist kein Consent-Banner n\u00f6tig.'],
					'Es findet kein Tracking und keine Analyse statt.'
				]
			},
			{
				heading: '8. Keine E-Mails',
				body: [
					'Die App versendet keine Verifizierungs-, Marketing- oder Passwort-Zur\u00fccksetzen-E-Mails.'
				]
			},
			{
				heading: '9. Hosting',
				body: [
					'Die App wird auf einem selbst betriebenen Server (Docker/Postgres) innerhalb der EU gehostet.'
				]
			},
			{
				heading: '10. Ihre Rechte',
				body: [
					'Sie haben das Recht auf Auskunft, Berichtigung, L\u00f6schung, Daten\u00fcbertragbarkeit, Widerspruch und Beschwerde bei einer Aufsichtsbeh\u00f6rde.',
					'Die Selbstbedienungskonto-L\u00f6schung auf der Profil-Seite l\u00f6scht s\u00e4mtliche personenbezogenen Daten per Kaskade.'
				]
			}
		]
	},
	en: {
		title: 'Privacy Policy',
		updated: 'Last updated: June 2026',
		sections: [
			{
				heading: '1. Controller',
				body: [
					operator.name,
					operator.street,
					operator.city,
					operator.country,
					`Email: ${operator.email}`
				]
			},
			{
				heading: '2. Account and registration',
				body: [
					'When you register we store: email address, name, and a hashed password (Better Auth). Legal basis: Art. 6(1)(b) GDPR (contract performance).'
				]
			},
			{
				heading: '3. Session data',
				body: [
					'Per session we store the IP address and User-Agent for authentication and security purposes (Better Auth Session model). Legal basis: Art. 6(1)(f) GDPR (legitimate interest in security).'
				]
			},
			{
				heading: '4. Preferences including allergies',
				body: [
					'We store dietary preferences, allergies (Art. 9 health data), household size, time budget, and language setting. Legal basis: Art. 9(2)(a) GDPR (explicit consent) and Art. 6(1)(b) GDPR. The data is used to personalise recipe suggestions.'
				]
			},
			{
				heading: '5. User content',
				body: [
					'Recipes, inventory items, and recipe-chat messages are stored in our Postgres database and deleted with the account.'
				]
			},
			{
				heading: '6. AI recipe generation (Anthropic / Claude)',
				body: [
					'When recipe generation or chat is used, we transmit inventory, dietary preferences, allergies, prompts, and conversation content to Anthropic (a US-based processor). EU standard contractual clauses apply.',
					['Anthropic privacy policy: ', { text: 'anthropic.com/privacy', href: 'https://www.anthropic.com/privacy' }],
					['Without an ', { code: 'ANTHROPIC_API_KEY' }, ' set, the app runs offline and sends nothing to Anthropic.']
				]
			},
			{
				heading: '7. Cookies and storage',
				body: [
					['We use two technically necessary cookies: a session cookie (Better Auth, authentication) and a ', { code: 'locale' }, ' cookie (~1 year, language preference). Both are required for the app to function, so no consent banner is needed.'],
					'There is no tracking or analytics.'
				]
			},
			{
				heading: '8. No emails',
				body: [
					'The app sends no verification, marketing, or password-reset emails.'
				]
			},
			{
				heading: '9. Hosting',
				body: [
					'The app is hosted on a self-operated server (Docker/Postgres) within the EU.'
				]
			},
			{
				heading: '10. Your rights',
				body: [
					'You have the right to access, rectification, erasure, data portability, objection, and to lodge a complaint with a supervisory authority.',
					'Self-service account deletion on the User page cascades all personal data.'
				]
			}
		]
	}
};
