/// <reference types="bun" />
// The chat system prompt must instruct the model to answer in the active locale.
// chat.ts imports provider.ts ($env/dynamic/private, Vite-only) — stub it for bun.

import { describe, test, expect, mock } from 'bun:test';

mock.module('$env/dynamic/private', () => ({ env: {} }));

const { buildChatSystem } = await import('./chat');

const recipe = {
	id: 'r1',
	title: 'Lentil bowl',
	summary: 'Hearty',
	servings: 4,
	prepMinutes: 30,
	category: null,
	ingredients: [{ id: 'i1', name: 'lentils', amount: 200, unit: 'g', position: 0 }],
	steps: ['Rinse', 'Simmer']
};

describe('chat system prompt — language follows the locale', () => {
	test('instructs the model to respond in German for locale "de"', () => {
		const system = buildChatSystem(recipe as any, null, 'de');
		expect(system).toContain('Respond in German.');
	});

	test('instructs the model to respond in English for locale "en"', () => {
		const system = buildChatSystem(recipe as any, null, 'en');
		expect(system).toContain('Respond in English.');
	});

	test('includes excluded ingredients as a hard constraint', () => {
		const system = buildChatSystem(
			recipe as any,
			{
				dietary: null,
				excludedIngredients: ['peanut'],
				householdSize: null,
				timeBudget: null,
				language: null
			},
			'en'
		);
		expect(system).toContain('excluded ingredients, never suggest these: peanut');
	});

	test('makes pescetarian restrictions explicit', () => {
		const system = buildChatSystem(
			recipe as any,
			{
				dietary: 'pescetarian',
				excludedIngredients: [],
				householdSize: null,
				timeBudget: null,
				language: null
			},
			'en'
		);
		expect(system).toContain('fish and shellfish are allowed. Never include meat or poultry.');
	});
});
