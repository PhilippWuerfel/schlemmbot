/// <reference types="bun" />

import { describe, expect, test } from 'bun:test';
import { generateInput, type CookInput } from './cook';
import {
	MAX_EXCLUDED_INGREDIENTS,
	MAX_EXCLUDED_INGREDIENT_LENGTH
} from './preferences';

const validInput = {
	intent: 'use_inventory',
	preferences: {
		dietary: 'vegetarian',
		excludedIngredients: ['peanuts'],
		householdSize: 4,
		timeBudget: 'quick'
	}
} satisfies CookInput;

describe('cook generation input', () => {
	test('accepts a complete temporary preference snapshot', () => {
		expect(generateInput.parse(validInput).preferences).toEqual(validInput.preferences);
	});

	test('requires every cooking preference field', () => {
		const input = {
			...validInput,
			preferences: { householdSize: 4, excludedIngredients: [] }
		};
		expect(generateInput.safeParse(input).success).toBe(false);
	});

	test('accepts pescetarian and rejects the retired omnivore value', () => {
		expect(
			generateInput.safeParse({
				...validInput,
				preferences: { ...validInput.preferences, dietary: 'pescetarian' }
			}).success
		).toBe(true);
		expect(
			generateInput.safeParse({
				...validInput,
				preferences: { ...validInput.preferences, dietary: 'omnivore' }
			}).success
		).toBe(false);
	});

	test('rejects an out-of-range serving count', () => {
		const input = {
			...validInput,
			preferences: { ...validInput.preferences, householdSize: 13 }
		};
		expect(generateInput.safeParse(input).success).toBe(false);
	});

	test('trims excluded ingredients and rejects empty values', () => {
		const trimmed = generateInput.parse({
			...validInput,
			preferences: { ...validInput.preferences, excludedIngredients: ['  peanuts  '] }
		});
		expect(trimmed.preferences.excludedIngredients).toEqual(['peanuts']);

		const empty = {
			...validInput,
			preferences: { ...validInput.preferences, excludedIngredients: ['  '] }
		};
		expect(generateInput.safeParse(empty).success).toBe(false);
	});

	test('bounds excluded ingredients sent to the model', () => {
		const tooMany = {
			...validInput,
			preferences: {
				...validInput.preferences,
				excludedIngredients: Array.from(
					{ length: MAX_EXCLUDED_INGREDIENTS + 1 },
					(_, index) => `ingredient-${index}`
				)
			}
		};
		expect(generateInput.safeParse(tooMany).success).toBe(false);

		const tooLong = {
			...validInput,
			preferences: {
				...validInput.preferences,
				excludedIngredients: ['x'.repeat(MAX_EXCLUDED_INGREDIENT_LENGTH + 1)]
			}
		};
		expect(generateInput.safeParse(tooLong).success).toBe(false);
	});
});
