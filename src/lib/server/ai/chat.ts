import { streamText } from 'ai';
import { chatModel, hasApiKey } from './provider';
import { formatQuantity } from '$lib/format';
import type { ChatRole } from '$lib/schemas/chat';
import type { PreferencesDto } from '$lib/preferences/types';
import type { RecipeDetail } from '$lib/recipes/types';
import { AI_LANGUAGE_NAME, type Locale } from '$lib/i18n/locales';
import { assertSuccessfulFinish } from './completion';
import { dietaryConstraint } from './prompt';

/** Cap each reply — the first of the chat cost controls (with windowed history + input caps). */
const CHAT_MAX_OUTPUT_TOKENS = 1024;

export type ChatTurn = { role: ChatRole; content: string };

function formatIngredient(i: { name: string; amount: number | null; unit: string | null }): string {
	const qty = formatQuantity(i.amount, i.unit);
	return qty ? `${i.name} (${qty})` : i.name;
}

/**
 * The chat system prompt: a byte-stable prefix for a given (recipe, prefs) — role +
 * the recipe as grounding + hard constraints. Stable across turns of one conversation,
 * so it can become a cached prompt prefix later; the volatile transcript follows it.
 */
export function buildChatSystem(
	recipe: RecipeDetail,
	prefs: PreferencesDto | null,
	locale: Locale
): string {
	const lines: Array<string | null> = [
		'You are a friendly, practical cooking assistant helping with ONE specific recipe.',
		'Answer questions about this recipe concisely. Keep the planetary health diet in mind.',
		`Respond in ${AI_LANGUAGE_NAME[locale]}.`,
		'',
		`Recipe: ${recipe.title}`,
		recipe.summary ? `Summary: ${recipe.summary}` : null,
		`Servings: ${recipe.servings}`,
		recipe.prepMinutes ? `Prep: ${recipe.prepMinutes} min` : null,
		'Ingredients:',
		...recipe.ingredients.map((i) => `- ${formatIngredient(i)}`),
		'Steps:',
		...recipe.steps.map((s, idx) => `${idx + 1}. ${s}`)
	];

	if (prefs?.excludedIngredients.length) {
		lines.push(
			`HARD CONSTRAINT — excluded ingredients, never suggest these: ${prefs.excludedIngredients.join(', ')}.`
		);
	}
	if (prefs?.dietary) {
		lines.push(dietaryConstraint(prefs.dietary));
	}

	lines.push(
		'',
		'If the user asks to CHANGE the recipe, suggest concrete changes (substitutions, amounts, steps) in plain text so they can apply them with the Edit button. For everything else, just answer.'
	);
	return lines.filter((l): l is string => l !== null).join('\n');
}

export type ChatEvent = { type: 'text'; delta: string };

/**
 * A streamed chat reply. `events` is consumed by the endpoint and forwarded to the
 * client as NDJSON; `text` resolves to the full assistant text (persisted).
 */
export type ChatStream = {
	events: AsyncIterable<ChatEvent>;
	text: Promise<string>;
};

export function streamChat(
	recipe: RecipeDetail,
	prefs: PreferencesDto | null,
	messages: ChatTurn[],
	locale: Locale
): ChatStream {
	if (!hasApiKey) return mockChatStream(locale);

	const result = streamText({
		model: chatModel,
		system: buildChatSystem(recipe, prefs, locale),
		messages,
		maxOutputTokens: CHAT_MAX_OUTPUT_TOKENS
	});

	let resolveText!: (v: string) => void;
	const text = new Promise<string>((r) => (resolveText = r));

	async function* events(): AsyncIterable<ChatEvent> {
		let acc = '';
		let finished = false;
		for await (const part of result.fullStream) {
			if (part.type === 'text-delta') {
				acc += part.text;
				yield { type: 'text', delta: part.text };
			} else if (part.type === 'error') {
				throw part.error ?? new Error('chat stream error');
			} else if (part.type === 'abort') {
				throw new Error('Chat stream aborted');
			} else if (part.type === 'finish') {
				assertSuccessfulFinish(part.finishReason, 'Chat');
				finished = true;
			}
		}
		if (!finished) throw new Error('Chat stream ended without a finish event');
		if (!acc.trim()) throw new Error('Chat response is empty');
		resolveText(acc);
	}

	return { events: events(), text };
}

const delay = () => new Promise<void>((resolve) => setTimeout(resolve, 60));

/**
 * Offline chat: no key → a canned, streamed reply so dev/agent mode and the chat UI
 * work without the network.
 */
export function mockChatStream(locale: Locale = 'en'): ChatStream {
	let resolveText!: (v: string) => void;
	const text = new Promise<string>((r) => (resolveText = r));

	async function* events(): AsyncIterable<ChatEvent> {
		const reply =
			locale === 'de'
				? 'Demo-Chat — ANTHROPIC_API_KEY setzen für echte Antworten. Für dieses Rezept sollte das gut funktionieren; würze nach Geschmack und achte auf die Garzeit.'
				: 'Demo chat — set ANTHROPIC_API_KEY for live answers. Based on this recipe, that should work well; adjust seasoning to taste and watch the cooking time.';
		const chunks = reply.match(/.{1,28}(\s|$)/g) ?? [reply];
		for (const chunk of chunks) {
			yield { type: 'text', delta: chunk };
			await delay();
		}
		resolveText(reply);
	}

	return { events: events(), text };
}
