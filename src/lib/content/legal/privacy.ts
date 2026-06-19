import { operator } from './operator';
import type { Section } from './types';

export interface PrivacyDoc {
	title: string;
	sections: Section[];
	updated: string;
}

export const privacy: { de: PrivacyDoc; en: PrivacyDoc } = {
	de: {
		title: 'Datenschutzerklärung',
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
					'Bei der Registrierung speichern wir: E-Mail-Adresse, Name und ein gehashtes Passwort (Better Auth). Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO (Vertragserfüllung).'
				]
			},
			{
				heading: '3. Sitzungsdaten',
				body: [
					'Pro Sitzung werden IP-Adresse und User-Agent zu Authentifizierungs- und Sicherheitszwecken gespeichert (Better-Auth-Session-Modell). Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an Sicherheit).'
				]
			},
			{
				heading: '4. Server-Logfiles',
				body: [
					'Beim Aufruf der App werden automatisch Zugriffsdaten in Server-Logfiles gespeichert: IP-Adresse, Datum und Uhrzeit des Zugriffs, die aufgerufene Ressource, die übertragene Datenmenge sowie User-Agent (Browser und Betriebssystem). Diese Daten dienen dem sicheren und stabilen Betrieb sowie der Erkennung und Abwehr von Angriffen. Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse). Die Logfiles werden gelöscht, sobald sie für diese Zwecke nicht mehr erforderlich sind, spätestens nach 14 Tagen.'
				]
			},
			{
				heading: '5. Einstellungen',
				body: [
					'Wir speichern Ernährungsvorlieben, Allergien (Art. 9 Gesundheitsdaten), Haushaltsgröße, Zeitbudget und Spracheinstellung. Rechtsgrundlage: Art. 9 Abs. 2 lit. a DSGVO (ausdrückliche Einwilligung) sowie Art. 6 Abs. 1 lit. b DSGVO. Die Daten werden verwendet, um Rezeptvorschläge zu personalisieren.',
					'Die Angabe dieser Daten ist freiwillig und optional. Ohne sie ist die App nutzbar; die Rezeptvorschläge sind dann jedoch weniger personalisiert. Angaben können jederzeit in den Einstellungen geändert oder gelöscht werden.'
				]
			},
			{
				heading: '6. Nutzerinhalte',
				body: [
					'Rezepte, Vorratseinträge und Rezept-Chat-Nachrichten werden in unserer Datenbank gespeichert und mit dem Konto gelöscht.'
				]
			},
			{
				heading: '7. KI-Rezepterstellung (Anthropic / Claude)',
				body: [
					'Wenn die Rezepterstellung oder der Chat genutzt wird, übermitteln wir Vorratsdaten, Ernährungsvorlieben, Allergien, Prompts und Gesprächsinhalte an Anthropic, einen Dienstleister mit Sitz in den USA, der die Daten in unserem Auftrag verarbeitet (Auftragsverarbeitung nach Art. 28 DSGVO). Die Verarbeitung richtet sich nach den Datenschutzbestimmungen von Anthropic; für die Übermittlung in die USA stützt sich Anthropic auf die EU-Standardvertragsklauseln.',
					'Wenn du die Kühlschrank-Scan-Funktion nutzt, übermitteln wir zusätzlich das aufgenommene Foto an Anthropic, um daraus Lebensmittelnamen zu erkennen. Das Bild wird ausschließlich für diese Erkennung und nur für die Dauer der Modellanfrage im Arbeitsspeicher verarbeitet; wir speichern es weder auf einem Datenträger noch in der Datenbank. Die erkannten Namen werden erst gespeichert, nachdem du sie bestätigt hast.',
					'Es findet keine automatisierte Entscheidungsfindung mit rechtlicher Wirkung oder ähnlich erheblicher Beeinträchtigung im Sinne von Art. 22 DSGVO statt; die Rezeptvorschläge sind unverbindliche Empfehlungen.',
					['Anthropic-Datenschutzerklärung: ', { text: 'anthropic.com/privacy', href: 'https://www.anthropic.com/privacy' }]
				]
			},
			{
				heading: '8. Cookies und Speicherung',
				body: [
					['Wir verwenden zwei technisch notwendige Cookies: ein Session-Cookie (Better Auth, Authentifizierung) und ein ', { code: 'locale' }, '-Cookie (ca. 1 Jahr, Spracheinstellung). Beide sind für den Betrieb der App erforderlich, daher ist kein Consent-Banner nötig.'],
					'Es findet kein Tracking und keine Analyse statt.'
				]
			},
			{
				heading: '9. Transaktionale E-Mails (Scaleway)',
				body: [
					'Zur Bestätigung deiner E-Mail-Adresse bei der Registrierung, zur Bestätigung einer Änderung deiner E-Mail-Adresse sowie zum Zurücksetzen deines Passworts versenden wir transaktionale E-Mails mit einem Bestätigungslink. Marketing- oder Werbe-E-Mails versenden wir nicht.',
					'Für den Versand nutzen wir den Dienst Transactional Email der Scaleway SAS (8 rue de la Ville-l’Évêque, 75008 Paris, Frankreich). Dabei übermitteln wir die Empfänger-E-Mail-Adresse und den Inhalt der jeweiligen E-Mail. Scaleway verarbeitet diese Daten ausschließlich in unserem Auftrag als Auftragsverarbeiter nach Art. 28 DSGVO; Verarbeitung und Zustellung erfolgen über Server in der EU. Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO (Vertragserfüllung) sowie Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an der Sicherheit und Verifizierung von Konten).',
					'Ein Tracking von Öffnungen oder Klicks findet nicht statt.',
					['Weitere Informationen: ', { text: 'scaleway.com', href: 'https://www.scaleway.com/en/transactional-email-tem/' }]
				]
			},
			{
				heading: '10. Hosting',
				body: [
					'Die App läuft auf einem von uns selbst verwalteten Server, der bei der IONOS SE (Elgendorfer Straße 57, 56410 Montabaur) in einem Rechenzentrum in Deutschland gehostet wird. IONOS stellt die Infrastruktur bereit und verarbeitet personenbezogene Daten ausschließlich in unserem Auftrag als Auftragsverarbeiter nach Art. 28 DSGVO. Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an sicherem und zuverlässigem Betrieb).',
					['Weitere Informationen: ', { text: 'ionos.de', href: 'https://www.ionos.de/' }]
				]
			},
			{
				heading: '11. Speicherdauer',
				body: [
					'Wir speichern personenbezogene Daten nur so lange, wie es für die genannten Zwecke erforderlich ist:',
					{
						list: [
							'Konto- und Profildaten einschließlich Einstellungen: bis zur Löschung des Kontos.',
							'Nutzerinhalte (Rezepte, Vorrat, Chat-Nachrichten): bis zur Löschung durch dich, spätestens bis zur Löschung des Kontos.',
							'Sitzungsdaten (IP-Adresse, User-Agent): bis zum Ablauf oder zur Beendigung der Sitzung.',
							'Server-Logfiles: spätestens nach 14 Tagen.'
						]
					},
					'Bei Löschung des Kontos werden alle zugehörigen personenbezogenen Daten per Kaskade gelöscht.'
				]
			},
			{
				heading: '12. Ihre Rechte',
				body: [
					'Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch sowie das Recht auf Beschwerde bei einer Aufsichtsbehörde.',
					'Soweit die Verarbeitung auf Ihrer Einwilligung beruht (insbesondere bei Gesundheitsdaten wie Allergien, Art. 9 Abs. 2 lit. a DSGVO), können Sie diese jederzeit mit Wirkung für die Zukunft widerrufen. Die Rechtmäßigkeit der bis zum Widerruf erfolgten Verarbeitung bleibt davon unberührt. Den Widerruf können Sie z. B. durch Löschen der betreffenden Angaben in den Einstellungen oder durch Löschen Ihres Kontos ausüben.',
					'Die Selbstbedienungskonto-Löschung auf der Profil-Seite löscht sämtliche personenbezogenen Daten per Kaskade.'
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
				heading: '4. Server log files',
				body: [
					'When the app is accessed, the server automatically stores access data in server log files: IP address, date and time of access, the requested resource, the amount of data transferred, and the user agent (browser and operating system). This data serves the secure and stable operation of the service and the detection and prevention of attacks. Legal basis: Art. 6(1)(f) GDPR (legitimate interest). Log files are deleted once they are no longer needed for these purposes, at the latest after 14 days.'
				]
			},
			{
				heading: '5. Preferences',
				body: [
					'We store dietary preferences, allergies (Art. 9 health data), household size, time budget, and language setting. Legal basis: Art. 9(2)(a) GDPR (explicit consent) and Art. 6(1)(b) GDPR. The data is used to personalise recipe suggestions.',
					'Providing this data is voluntary and optional. The app works without it; recipe suggestions are then simply less personalised. You can change or delete these entries at any time in your settings.'
				]
			},
			{
				heading: '6. User content',
				body: [
					'Recipes, inventory items, and recipe-chat messages are stored in our database and deleted with the account.'
				]
			},
			{
				heading: '7. AI recipe generation (Anthropic / Claude)',
				body: [
					'When recipe generation or chat is used, we transmit inventory, dietary preferences, allergies, prompts, and conversation content to Anthropic, a service provider based in the USA that processes the data on our behalf (processing under Art. 28 GDPR). The processing is governed by Anthropic’s data processing terms; for the transfer to the USA, Anthropic relies on the EU standard contractual clauses.',
					'If you use the fridge-scan feature, we additionally transmit the photo you take to Anthropic to detect food names from it. The image is processed solely for that detection and only for the duration of the model request, held in memory; we do not store it on disk or in the database. Detected names are saved only after you confirm them.',
					'There is no automated decision-making producing legal effects or similarly significant effects within the meaning of Art. 22 GDPR; recipe suggestions are non-binding recommendations.',
					['Anthropic privacy policy: ', { text: 'anthropic.com/privacy', href: 'https://www.anthropic.com/privacy' }]
				]
			},
			{
				heading: '8. Cookies and storage',
				body: [
					['We use two technically necessary cookies: a session cookie (Better Auth, authentication) and a ', { code: 'locale' }, ' cookie (~1 year, language preference). Both are required for the app to function, so no consent banner is needed.'],
					'There is no tracking or analytics.'
				]
			},
			{
				heading: '9. Transactional emails (Scaleway)',
				body: [
					'To confirm your email address at registration, to confirm a change of your email address, and to reset your password, we send transactional emails containing a confirmation link. We do not send marketing or promotional emails.',
					'For delivery we use the Transactional Email service of Scaleway SAS (8 rue de la Ville-l’Évêque, 75008 Paris, France). We transmit the recipient email address and the content of the respective email. Scaleway processes this data exclusively on our behalf as a processor within the meaning of Art. 28 GDPR; processing and delivery take place on servers in the EU. Legal basis: Art. 6(1)(b) GDPR (contract performance) and Art. 6(1)(f) GDPR (legitimate interest in account security and verification).',
					'No tracking of opens or clicks takes place.',
					['More information: ', { text: 'scaleway.com', href: 'https://www.scaleway.com/en/transactional-email-tem/' }]
				]
			},
			{
				heading: '10. Hosting',
				body: [
					'The app runs on a server we manage ourselves, hosted by IONOS SE (Elgendorfer Straße 57, 56410 Montabaur, Germany) in a data centre in Germany. IONOS provides the infrastructure and processes personal data exclusively on our behalf as a processor within the meaning of Art. 28 GDPR. Legal basis: Art. 6(1)(f) GDPR (legitimate interest in secure and reliable operation).',
					['More information: ', { text: 'ionos.de', href: 'https://www.ionos.de/' }]
				]
			},
			{
				heading: '11. Storage period',
				body: [
					'We store personal data only for as long as necessary for the stated purposes:',
					{
						list: [
							'Account and profile data including settings: until the account is deleted.',
							'User content (recipes, inventory, chat messages): until you delete it, at the latest until the account is deleted.',
							'Session data (IP address, user agent): until the session expires or ends.',
							'Server log files: at the latest after 14 days.'
						]
					},
					'When the account is deleted, all associated personal data is deleted by cascade.'
				]
			},
			{
				heading: '12. Your rights',
				body: [
					'You have the right to access, rectification, erasure, restriction of processing, data portability, and objection, as well as the right to lodge a complaint with a supervisory authority.',
					'Where processing is based on your consent (in particular for health data such as allergies, Art. 9(2)(a) GDPR), you can withdraw it at any time with effect for the future. The lawfulness of processing carried out before the withdrawal remains unaffected. You can exercise the withdrawal, for example, by deleting the relevant entries in your settings or by deleting your account.',
					'Self-service account deletion on the User page cascades all personal data.'
				]
			}
		]
	}
};
