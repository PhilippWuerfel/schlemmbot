import { RECIPE_COUNT } from './prompt';
import type { RecipeDraft } from './schema';
import type { GenerateContext } from './types';

/**
 * Offline fallback used whenever no API key is set, so `bun run dev` and agent
 * mode never need the network. Returns RECIPE_COUNT plausible English drafts
 * derived from the inventory; pair with the `mock: true` flag so the UI shows a
 * "Demo recipes" badge and live output is never mistaken for canned output.
 */
export function mockRecipes(ctx: GenerateContext): RecipeDraft[] {
	const servings = ctx.prefs?.householdSize ?? 2;
	const stock = ctx.inventory.map((i) => i.name);
	const fallback = ['lentils', 'brown rice', 'seasonal vegetables'];
	const main = (i: number) => stock[i] ?? fallback[i];

	const templates = [
		{
			title: `Hearty ${main(0)} & lentil bowl`,
			summary: `A plant-forward bowl built around ${main(0)}, grounded in the planetary health diet.`,
			prepMinutes: 30,
			ingredients: [main(0), 'lentils', 'brown rice', 'olive oil']
		},
		{
			title: `One-pot ${main(1)} stew`,
			summary: `A budget-friendly stew leaning on ${main(1)} and pantry staples.`,
			prepMinutes: 40,
			ingredients: [main(1), 'canned tomatoes', 'onion', 'garlic']
		},
		{
			title: `Roasted ${main(2)} traybake`,
			summary: `A simple traybake to explore new flavours with ${main(2)}.`,
			prepMinutes: 35,
			ingredients: [main(2), 'chickpeas', 'mixed herbs', 'lemon']
		}
	];

	return templates.slice(0, RECIPE_COUNT).map((t) => ({
		title: t.title,
		summary: t.summary,
		servings,
		prepMinutes: t.prepMinutes,
		ingredients: [...new Set(t.ingredients)].map((name) => ({ name, amount: null, unit: null })),
		steps: [
			'Prepare and chop the main ingredients.',
			'Cook the base over medium heat until softened.',
			'Combine everything, season to taste, and simmer until cooked through.'
		]
	}));
}
