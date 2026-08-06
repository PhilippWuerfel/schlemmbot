import type { Locale } from '$lib/i18n/locales';
import type { Section } from './types';

export interface AboutDoc {
	title: string;
	sections: Section[];
	contactLine: string;
}

export const about: Record<Locale, AboutDoc> = {
	en: {
		title: 'About',
		sections: [
			{
				heading: 'What is SCHLEMMERai?',
				body: [
					'SCHLEMMERai is a personal cooking companion that generates recipes from what you already have in your kitchen, within your dietary choices and the ingredients you avoid.'
				]
			},
			{
				heading: 'Planetary Health Diet',
				body: [
					'SCHLEMMERai wants to help you cook more easily according to the principles of the Planetary Health Diet: healthy for you and gentle on the planet\u2019s resources. That\u2019s why recipe suggestions are selected by default to support these goals.',
					'That said: your preferences, dietary choices, and excluded ingredients always take priority. SCHLEMMERai wants to inspire, not prescribe.'
				]
			},
			{
				heading: 'Who runs this?',
				body: ['A private side-project by Philipp W\u00fcrfel.']
			}
		],
		contactLine: 'Contact:'
	},
	de: {
		title: '\u00dcber',
		sections: [
			{
				heading: 'Was ist SCHLEMMERai?',
				body: [
					'SCHLEMMERai ist ein pers\u00f6nlicher Kochbegleiter, der aus dem, was du gerade in der K\u00fcche hast, Rezepte passend zu deiner Ern\u00e4hrungsweise und den Lebensmitteln erstellt, die du meidest.'
				]
			},
			{
				heading: 'Planetary Health Diet',
				body: [
					'SCHLEMMERai m\u00f6chte dir helfen, einfacher nach den Prinzipien der Planetary Health Diet zu kochen: gesund f\u00fcr dich und ressourcenschonend f\u00fcr den Planeten. Deshalb werden Rezeptvorschl\u00e4ge standardm\u00e4\u00dfig so ausgew\u00e4hlt, dass sie diese Ziele unterst\u00fctzen.',
					'Dabei gilt: Deine Vorlieben, Ern\u00e4hrungsweise und ausgeschlossenen Zutaten haben immer Vorrang. SCHLEMMERai m\u00f6chte inspirieren, nicht vorschreiben.'
				]
			},
			{
				heading: 'Wer betreibt das?',
				body: ['Ein privates Nebenprojekt von Philipp W\u00fcrfel.']
			}
		],
		contactLine: 'Kontakt:'
	}
};
