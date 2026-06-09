import { generateText, Output } from 'ai';
import { recipeModel, hasApiKey } from './provider';
import { recipeEditInput, type RecipeEditInput } from '$lib/schemas/recipe';
import type { RecipeDetail } from '$lib/recipes/types';
import type { PreferencesDto } from '$lib/preferences/types';
import { AI_LANGUAGE_NAME, type Locale } from '$lib/i18n/locales';
import type { ChatTurn } from './chat';

/**
 * The second step of the two-step edit flow. The cheap chat model only detected the
 * intent (proposeRecipeEdit, a one-line `changeSummary`); here the STRONGER recipe
 * model rewrites the full structured recipe — grounded in the current recipe, the
 * windowed conversation, and the summary. The result is validated against
 * `recipeEditInput` and returned, NOT persisted: the user reviews/edits a diff and
 * confirms before anything is written. No key → a deterministic mock proposal.
 */
export type EditProposal = { recipe: RecipeEditInput; mock: boolean };

function recipeAsText(recipe: RecipeDetail): string {
	const ingredients = recipe.ingredients
		.map((i) => `- ${[i.amount ?? '', i.unit ?? '', i.name].join(' ').trim()}`)
		.join('\n');
	const steps = recipe.steps.map((s, idx) => `${idx + 1}. ${s}`).join('\n');
	return [
		`Title: ${recipe.title}`,
		recipe.summary ? `Summary: ${recipe.summary}` : 'Summary: (none)',
		`Servings: ${recipe.servings}`,
		recipe.prepMinutes ? `Prep minutes: ${recipe.prepMinutes}` : 'Prep minutes: (none)',
		'Ingredients:',
		ingredients || '(none)',
		'Steps:',
		steps || '(none)'
	].join('\n');
}

export function buildEditSystem(prefs: PreferencesDto | null, locale: Locale): string {
	const lines = [
		'You revise a single recipe based on a requested change.',
		'Return the COMPLETE updated recipe, keeping the parts the change does not affect.',
		'Keep it aligned with the planetary health diet where reasonable.',
		`Write the recipe's text content in ${AI_LANGUAGE_NAME[locale]}.`
	];
	if (prefs?.allergies?.length) {
		lines.push(`HARD CONSTRAINT — never include allergens: ${prefs.allergies.join(', ')}.`);
	}
	if (prefs?.dietary) {
		lines.push(`HARD CONSTRAINT — dietary preference: ${prefs.dietary}. Never violate it.`);
	}
	return lines.join('\n');
}

function buildEditPrompt(recipe: RecipeDetail, changeSummary: string, conversation: ChatTurn[]): string {
	const convo = conversation.map((m) => `${m.role}: ${m.content}`).join('\n');
	return [
		'Current recipe:',
		recipeAsText(recipe),
		'',
		convo ? `Recent conversation:\n${convo}\n` : '',
		`Requested change: ${changeSummary}`,
		'',
		'Produce the full updated recipe.'
	]
		.filter((l) => l !== '')
		.join('\n');
}

export async function proposeEdit(
	recipe: RecipeDetail,
	prefs: PreferencesDto | null,
	changeSummary: string,
	conversation: ChatTurn[],
	locale: Locale
): Promise<EditProposal> {
	if (!hasApiKey) return { recipe: mockEdit(recipe, changeSummary), mock: true };

	const { output } = await generateText({
		model: recipeModel,
		output: Output.object({ schema: recipeEditInput }),
		system: buildEditSystem(prefs, locale),
		prompt: buildEditPrompt(recipe, changeSummary, conversation),
		maxOutputTokens: 1500
	});

	return { recipe: output, mock: false };
}

/**
 * Offline proposal: echoes the current recipe with the change noted, so the
 * review/confirm UI works without a key. Deterministic and schema-valid.
 */
export function mockEdit(recipe: RecipeDetail, changeSummary: string): RecipeEditInput {
	return {
		title: `${recipe.title} (suggested)`,
		summary: recipe.summary,
		servings: recipe.servings,
		prepMinutes: recipe.prepMinutes,
		ingredients: recipe.ingredients.map((i, position) => ({
			name: i.name,
			amount: i.amount,
			unit: i.unit,
			position
		})),
		steps: [...recipe.steps, `Adjust to: ${changeSummary}`]
	};
}
