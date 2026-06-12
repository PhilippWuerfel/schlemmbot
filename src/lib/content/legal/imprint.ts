import { operator } from './operator';
import type { Section } from './types';

export interface ImprintDoc {
	title: string;
	sections: Section[];
	note: string;
}

export const imprint: { de: ImprintDoc; en: ImprintDoc } = {
	de: {
		title: 'Impressum',
		sections: [
			{
				heading: 'Angaben gem\u00e4\u00df \u00a7 5 DDG (TMG)',
				body: [
					operator.name,
					operator.street,
					operator.city,
					operator.country
				]
			},
			{
				heading: 'Kontakt',
				body: [
					`Telefon: ${operator.phone}`,
					`E-Mail: ${operator.email}`
				]
			},
			{
				heading: 'Haftungsausschluss \u2013 Haftung f\u00fcr Inhalte',
				body: [
					'Die Inhalte dieser Seite wurden mit gr\u00f6\u00dfter Sorgfalt erstellt. F\u00fcr die Richtigkeit, Vollst\u00e4ndigkeit und Aktualit\u00e4t der Inhalte kann jedoch keine Gew\u00e4hr \u00fcbernommen werden.',
					'Als Diensteanbieter sind wir gem\u00e4\u00df \u00a7 7 Abs.1 DDG f\u00fcr eigene Inhalte auf diesen Seiten nach den allgemeinen Gesetzen verantwortlich. Nach \u00a7\u00a7 8 bis 10 DDG sind wir als Diensteanbieter jedoch nicht verpflichtet, \u00fcbermittelte oder gespeicherte fremde Informationen zu \u00fcberwachen oder nach Umst\u00e4nden zu forschen, die auf eine rechtswidrige T\u00e4tigkeit hinweisen.'
				]
			},
			{
				heading: 'Haftung f\u00fcr Links',
				body: [
					'Dieses Angebot enth\u00e4lt Links zu externen Webseiten Dritter, auf deren Inhalte wir keinen Einfluss haben. Deshalb k\u00f6nnen wir f\u00fcr diese fremden Inhalte auch keine Gew\u00e4hr \u00fcbernehmen. F\u00fcr die Inhalte der verlinkten Seiten ist stets der jeweilige Anbieter oder Betreiber der Seiten verantwortlich.'
				]
			},
			{
				heading: 'Urheberrecht',
				body: [
					'Die durch den Seitenbetreiber erstellten Inhalte und Werke auf diesen Seiten unterliegen dem deutschen Urheberrecht. Die Vervielf\u00e4ltigung, Bearbeitung, Verbreitung und jede Art der Verwertung au\u00dferhalb der Grenzen des Urheberrechtes bed\u00fcrfen der schriftlichen Zustimmung des jeweiligen Autors bzw. Erstellers.'
				]
			}
		],
		note: 'Dieses Impressum gilt für das private Projekt "SCHLEMMERai" von Philipp Würfel.'
	},
	en: {
		title: 'Imprint (Impressum)',
		sections: [
			{
				heading: 'Service provider (\u00a7 5 DDG / TMG)',
				body: [
					operator.name,
					operator.street,
					operator.city,
					operator.country
				]
			},
			{
				heading: 'Contact',
				body: [
					`Phone: ${operator.phone}`,
					`Email: ${operator.email}`
				]
			},
			{
				heading: 'Disclaimer \u2014 liability for content',
				body: [
					'The content of this site has been created with the utmost care. However, no guarantee can be given for the accuracy, completeness, or timeliness of the content.',
					'As a service provider, we are responsible for our own content on these pages under the general laws (\u00a7 7(1) DDG). Under \u00a7\u00a7 8\u201310 DDG, however, we are not obliged to monitor transmitted or stored third-party information or to investigate circumstances that indicate illegal activity.'
				]
			},
			{
				heading: 'Liability for links',
				body: [
					'This site contains links to external third-party websites over whose content we have no influence. Therefore we cannot accept any liability for such third-party content. The respective provider or operator of the linked pages is always responsible for their content.'
				]
			},
			{
				heading: 'Copyright',
				body: [
					'The content and works created by the site operator on these pages are subject to German copyright law. Reproduction, editing, distribution, or any form of commercialisation beyond the limits of copyright law requires the written consent of the respective author or creator.'
				]
			}
		],
		note: 'This imprint applies to the private project "SCHLEMMERai" by Philipp Würfel.'
	}
};
