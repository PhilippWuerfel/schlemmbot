import type { CookIntent } from '$lib/schemas/cook';
import { AI_LANGUAGE_NAME, type Locale } from '$lib/i18n/locales';
import type { Dietary } from '$lib/preferences/types';
import { phdSummary } from './reference';
import type { GenerateContext } from './types';

/** Recipes generated per request (owner decision). Kept in one place. */
export const RECIPE_COUNT = 3;

const INTENT_GUIDANCE: Record<CookIntent, string> = {
	use_inventory: 'Prioritise ingredients the user already has in stock.',
	budget: 'Favour cheap, common pantry staples and keep the shopping list short.',
	explore: 'Suggest something new and a little adventurous; inventory is optional.'
};

/**
 * The prompt is assembled from named, optional **snippets** so context can be
 * plugged in or out without rewriting the prompt. Each snippet returns its text,
 * or `null` to omit itself. To add or remove context (e.g. a future per-user
 * cookbook), add/remove an entry in `SYSTEM_SNIPPETS` / `USER_SNIPPETS` below.
 *
 * Two layers, matching the LLM's two inputs:
 * - SYSTEM snippets are static (no per-request data) so `buildSystem()` stays
 *   byte-stable and can serve as a cacheable prefix. Per-user grounding belongs
 *   in the USER layer (volatile), not here.
 * - USER snippets are built from the request context (intent, inventory, prefs,
 *   free-text). This is where the user steers the result.
 */
type SystemSnippet = { key: string; render: () => string | null };
type UserSnippet = { key: string; render: (ctx: GenerateContext) => string | null };

const DIETARY_CONSTRAINTS = {
	pescetarian:
		'Dietary preference (HARD constraint): fish and shellfish are allowed. Never include meat or poultry.',
	vegetarian:
		'Dietary preference (HARD constraint): never include meat, poultry, fish, or shellfish.',
	vegan: 'Dietary preference (HARD constraint): never include animal-derived ingredients.'
} as const;

export function dietaryConstraint(dietary: Dietary): string {
	return DIETARY_CONSTRAINTS[dietary];
}

const SYSTEM_SNIPPETS: SystemSnippet[] = [
	{
		key: 'role',
		render: () => 'You are a cooking assistant for the planetary health diet.'
	},
	{
		key: 'phd-reference',
		render: () =>
			[
				'Use the planetary health diet below as the DEFAULT guidance for every recipe:',
				'favour the food groups with high reference intakes (vegetables, whole grains,',
				'legumes) and keep the low-intake ones (red meat, other animal foods, added',
				"sugar) small. This is guidance, not a hard rule — an explicit user request may",
				'override it (see the rules in the user message).',
				'',
				phdSummary
			].join('\n')
	}
	// Plug-in point — future per-user PHD context (e.g. the user's saved/favourite
	// recipes as extra grounding). It is per-user, so it would be added to
	// USER_SNIPPETS to keep this system prefix frozen/cacheable.
];

const USER_SNIPPETS: UserSnippet[] = [
	{
		key: 'task',
		render: () => `Generate exactly ${RECIPE_COUNT} recipes.`
	},
	{
		key: 'intent',
		render: ({ input }) => `Goal: ${INTENT_GUIDANCE[input.intent]}`
	},
	{
		key: 'free-text',
		render: ({ input }) =>
			input.prompt
				? `The user explicitly asked: "${input.prompt}". Honour this request — it may ` +
					'override the planetary-health-diet defaults, but never the excluded ingredient or dietary ' +
					'constraints below.'
				: null
	},
	{ key: 'inventory', render: ({ inventory }) => renderInventory(inventory) },
	{
		key: 'preferences',
		render: ({ input }) => renderPreferences(input.preferences)
	},
	// Plug-in point — future per-user cookbook / favourites would slot in here.
	{ key: 'rules', render: (ctx) => renderRules(ctx) }
];

function renderInventory(inventory: GenerateContext['inventory']): string {
	if (!inventory.length) return 'The inventory is empty — lean on common pantry staples.';
	const lines = ['Ingredients currently in the inventory:'];
	for (const item of inventory) {
		const qty = [item.quantity, item.unit].filter((v) => v != null && v !== '').join(' ');
		lines.push(`- ${item.name}${qty ? ` (${qty})` : ''}`);
	}
	return lines.join('\n');
}

function renderPreferences(prefs: GenerateContext['input']['preferences']): string | null {
	const lines: string[] = [];
	if (prefs.dietary) lines.push(dietaryConstraint(prefs.dietary));
	if (prefs.excludedIngredients.length)
		lines.push(
			`Excluded ingredients (HARD constraint — never include): ${prefs.excludedIngredients.join(', ')}.`
		);
	if (prefs.timeBudget) lines.push(`Time budget: ${prefs.timeBudget}.`);
	return lines.length ? lines.join('\n') : null;
}

function renderRules(ctx: GenerateContext): string {
	const servings = ctx.input.preferences.householdSize;
	return [
		'Rules:',
		`- Respond in ${AI_LANGUAGE_NAME[ctx.locale]}.`,
		`- Return exactly ${RECIPE_COUNT} recipes.`,
		'- Excluded ingredients and dietary preference are HARD constraints — never violate them.',
		'- The planetary health diet is the default guidance; if the user explicitly asks for',
		'  something outside it, honour the request while staying as close to the diet as is',
		'  reasonable.',
		`- Scale each recipe's servings to ${servings ?? 2} ${servings ? 'people' : '(default)'}.`
	].join('\n');
}

function assemble(sections: (string | null)[]): string {
	return sections.filter((s): s is string => Boolean(s)).join('\n\n');
}

/**
 * The frozen system prefix: assistant role + the static PHD grounding. Stays
 * byte-stable so it can serve as a cacheable prompt prefix — nothing dynamic here.
 */
export function buildSystem(): string {
	return assemble(SYSTEM_SNIPPETS.map((s) => s.render()));
}

/** The volatile part: intent, inventory, preferences, free-text, and the fixed rules. */
export function buildUser(ctx: GenerateContext): string {
	return assemble(USER_SNIPPETS.map((s) => s.render(ctx)));
}

/**
 * Vision (fridge-photo scan, ADR 0011). Two layers, same split as the recipe prompt:
 * `buildVisionSystem()` carries the static extraction rules and stays byte-stable
 * (cacheable prefix); the only per-request part is the locale line, which lives in
 * `buildVisionUser(locale)`. The model emits NAMES (+ an optional discrete count);
 * quantity is the user's job, so the rules forbid estimating loose-food weight.
 */
const VISION_SYSTEM = [
	'You identify food items in a photo of a fridge or pantry so the user can stock their kitchen inventory.',
	'List ONLY food that is clearly visible. Do NOT guess at items that are hidden, stacked behind others, or occluded.',
	'Read a PRINTED net weight or unit count off a package label only when it is clearly legible.',
	'NEVER estimate the weight of loose or partially-used food — quantity is the user’s to fill in.',
	'Give a count ONLY for clearly countable discrete units (e.g. 3 eggs, 2 yoghurt pots); otherwise use null.',
	'Rate confidence per item: "high", "medium", or "low".'
].join('\n');

export function buildVisionSystem(): string {
	return VISION_SYSTEM;
}

export function buildVisionUser(locale: Locale): string {
	return `List the food items you can see in this photo. Name each item in ${AI_LANGUAGE_NAME[locale]}.`;
}
