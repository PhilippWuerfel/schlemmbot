import { RECIPE_COUNT } from './prompt';
import type { RecipeDraft } from './schema';
import type { DetectionResult, GenerateContext, RecipeStream } from './types';
import type { Locale } from '$lib/i18n/locales';

/**
 * Offline fallback used whenever no API key is set, so `bun run dev` and agent
 * mode never need the network. Returns RECIPE_COUNT plausible English drafts
 * derived from the inventory; pair with the `mock: true` flag so the UI shows a
 * "Demo recipes" badge and live output is never mistaken for canned output.
 */
export function mockRecipes(ctx: GenerateContext): RecipeDraft[] {
	const servings = ctx.input.preferences.householdSize ?? 2;
	const excluded = new Set(
		ctx.input.preferences.excludedIngredients.map((ingredient) => ingredient.trim().toLocaleLowerCase())
	);
	const isAllowed = (name: string) => !excluded.has(name.toLocaleLowerCase());
	// Inventory has no dietary metadata, so only unrestricted diets can safely use it.
	const canUseInventory =
		ctx.input.preferences.dietary == null || ctx.input.preferences.dietary === 'omnivore';
	const stock = canUseInventory ? ctx.inventory.map((item) => item.name).filter(isAllowed) : [];
	const fallback = [
		'lentils',
		'brown rice',
		'seasonal vegetables',
		'chickpeas',
		'whole-grain pasta',
		'potatoes',
		'beans',
		'quinoa',
		'cabbage',
		'carrots',
		'tofu',
		'oats'
	].filter(isAllowed);
	const available = [...stock, ...fallback];
	let genericMain = 'seasonal produce';
	let genericIndex = 2;
	while (!isAllowed(genericMain)) genericMain = `seasonal produce option ${genericIndex++}`;
	const main = (index: number) => available[index] ?? genericMain;
	const prepMinutes = (minutes: number) =>
		ctx.input.preferences.timeBudget === 'quick' ? Math.min(minutes, 30) : minutes;

	const templates = [
		{
			title: `Hearty ${main(0)} grain bowl`,
			summary: `A plant-forward bowl built around ${main(0)}, grounded in the planetary health diet.`,
			prepMinutes: 30,
			ingredients: [main(0), 'lentils', 'brown rice', 'olive oil'].filter(isAllowed)
		},
		{
			title: `One-pot ${main(1)} stew`,
			summary: `A budget-friendly stew leaning on ${main(1)} and pantry staples.`,
			prepMinutes: 40,
			ingredients: [main(1), 'canned tomatoes', 'onion', 'garlic'].filter(isAllowed)
		},
		{
			title: `Roasted ${main(2)} traybake`,
			summary: `A simple traybake to explore new flavours with ${main(2)}.`,
			prepMinutes: 35,
			ingredients: [main(2), 'chickpeas', 'mixed herbs', 'lemon'].filter(isAllowed)
		}
	];

	return templates.slice(0, RECIPE_COUNT).map((t) => ({
		title: t.title,
		summary: t.summary,
		servings,
		prepMinutes: prepMinutes(t.prepMinutes),
		ingredients: [...new Set(t.ingredients)].map((name) => ({ name, amount: null, unit: null })),
		steps: [
			'Prepare and chop the main ingredients.',
			'Cook the base over medium heat until softened.',
			'Combine everything, season to taste, and simmer until cooked through.'
		]
	}));
}

const reveal = () => new Promise<void>((resolve) => setTimeout(resolve, 180));

/**
 * Streaming counterpart of `mockRecipes`: emits the same canned drafts as a
 * staggered, progressively-revealed stream so agent/offline mode exercises the
 * real streaming UI without a key. `recipes` resolves to the full set (which the
 * caller persists), and `mock` flags it so the UI shows the "Demo recipes" badge.
 */
export function mockRecipeStream(ctx: GenerateContext): RecipeStream {
	const full = mockRecipes(ctx);

	async function* partials() {
		// 1) titles appear, 2) the headline fields fill in, 3) the full draft.
		yield { recipes: full.map((r) => ({ title: r.title })) };
		await reveal();
		yield {
			recipes: full.map((r) => ({
				title: r.title,
				summary: r.summary,
				servings: r.servings,
				prepMinutes: r.prepMinutes
			}))
		};
		await reveal();
		yield { recipes: full };
	}

	return {
		partialObjectStream: partials(),
		recipes: Promise.resolve(full),
		completion: Promise.resolve(),
		mock: true
	};
}

/**
 * Offline fallback for the fridge-photo scan (ADR 0011): with no API key the vision
 * service accepts and ignores the image and returns this canned list, flagged
 * `mock: true` so the review screen shows a "Demo scan" badge. A spread of
 * confidences exercises the low-confidence flagging in the UI. Fresh copies each
 * call so callers can mutate the rows safely.
 */
const DEMO_DETECTED = {
	de: [
	{ name: 'Vollmilch', count: 1, confidence: 'high' },
	{ name: 'Eier', count: 6, confidence: 'high' },
	{ name: 'Nudeln', count: null, confidence: 'medium' },
	{ name: 'Karotten', count: null, confidence: 'medium' },
	{ name: 'Joghurt', count: 2, confidence: 'low' }
	],
	en: [
		{ name: 'Whole milk', count: 1, confidence: 'high' },
		{ name: 'Eggs', count: 6, confidence: 'high' },
		{ name: 'Pasta', count: null, confidence: 'medium' },
		{ name: 'Carrots', count: null, confidence: 'medium' },
		{ name: 'Yogurt', count: 2, confidence: 'low' }
	]
} satisfies Record<Locale, DetectionResult['items']>;

export function mockDetectedIngredients(locale: Locale): DetectionResult {
	return { items: DEMO_DETECTED[locale].map((item) => ({ ...item })), mock: true };
}
