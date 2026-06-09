import { streamText, tool } from 'ai';
import { z } from 'zod';
import { chatModel, hasApiKey } from './provider';
import type { ChatRole } from '$lib/schemas/chat';
import type { PreferencesDto } from '$lib/preferences/types';
import type { RecipeDetail } from '$lib/recipes/types';
import { AI_LANGUAGE_NAME, type Locale } from '$lib/i18n/locales';

/** Cap each reply — the first of the chat cost controls (with windowed history + input caps). */
const CHAT_MAX_OUTPUT_TOKENS = 1024;

export type ChatTurn = { role: ChatRole; content: string };

/**
 * Proposal-only tool: it has NO `execute`, so the model can only *propose* an edit,
 * never apply one. When the user asks to change the recipe, the model calls this with
 * a one-line summary; the client turns that into a full, human-confirmed structured
 * proposal via the propose endpoint (the two-step edit flow). Questions are answered
 * as plain text and never touch this tool.
 */
export const proposeRecipeEdit = tool({
	description:
		'Call ONLY when the user wants to change/modify THIS recipe (e.g. "make it vegan", "halve it", "swap butter for oil", "no oven"). Never call it for questions. Pass a concise one-line summary of the requested change.',
	inputSchema: z.object({ changeSummary: z.string().min(1) })
});

function formatIngredient(i: { name: string; amount: number | null; unit: string | null }): string {
	const qty = [i.amount ?? '', i.unit ?? ''].join(' ').trim();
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

	if (prefs?.allergies?.length) {
		lines.push(`HARD CONSTRAINT — allergies, never suggest these: ${prefs.allergies.join(', ')}.`);
	}
	if (prefs?.dietary) {
		lines.push(`HARD CONSTRAINT — dietary preference: ${prefs.dietary}. Never violate it.`);
	}

	lines.push(
		'',
		'If the user asks to CHANGE the recipe, call the proposeRecipeEdit tool with a one-line summary rather than rewriting it in your reply. For everything else, just answer.'
	);
	return lines.filter((l): l is string => l !== null).join('\n');
}

export type ChatEvent = { type: 'text'; delta: string } | { type: 'propose'; changeSummary: string };

/**
 * A streamed chat reply. `events` is consumed by the endpoint and forwarded to the
 * client as NDJSON; `text` resolves to the full assistant text (persisted); `proposal`
 * resolves to the change summary if the model called proposeRecipeEdit, else null.
 */
export type ChatStream = {
	events: AsyncIterable<ChatEvent>;
	text: Promise<string>;
	proposal: Promise<string | null>;
	mock: boolean;
};

export function streamChat(
	recipe: RecipeDetail,
	prefs: PreferencesDto | null,
	messages: ChatTurn[],
	locale: Locale
): ChatStream {
	if (!hasApiKey) return mockChatStream(messages, locale);

	const result = streamText({
		model: chatModel,
		system: buildChatSystem(recipe, prefs, locale),
		messages,
		tools: { proposeRecipeEdit },
		maxOutputTokens: CHAT_MAX_OUTPUT_TOKENS
	});

	let resolveText!: (v: string) => void;
	let resolveProposal!: (v: string | null) => void;
	const text = new Promise<string>((r) => (resolveText = r));
	const proposal = new Promise<string | null>((r) => (resolveProposal = r));

	async function* events(): AsyncIterable<ChatEvent> {
		let acc = '';
		let proposed: string | null = null;
		for await (const part of result.fullStream) {
			if (part.type === 'text-delta') {
				acc += part.text;
				yield { type: 'text', delta: part.text };
			} else if (part.type === 'tool-call' && part.toolName === 'proposeRecipeEdit') {
				proposed = (part.input as { changeSummary: string }).changeSummary;
				yield { type: 'propose', changeSummary: proposed };
			} else if (part.type === 'error') {
				throw part.error ?? new Error('chat stream error');
			}
		}
		resolveText(acc);
		resolveProposal(proposed);
	}

	return { events: events(), text, proposal, mock: false };
}

const delay = () => new Promise<void>((resolve) => setTimeout(resolve, 60));

/**
 * Offline chat: no key → a canned, streamed reply so dev/agent mode and the chat UI
 * work without the network. If the latest user message reads like an edit request it
 * emits a propose event (exercising that path); otherwise it streams a short answer.
 */
export function mockChatStream(messages: ChatTurn[], locale: Locale = 'en'): ChatStream {
	const last = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
	const wantsEdit =
		/\b(vegan|vegetarian|swap|replace|instead|without|make it|change|halve|double|spicier|gluten|dairy)\b/i.test(
			last
		);

	let resolveText!: (v: string) => void;
	let resolveProposal!: (v: string | null) => void;
	const text = new Promise<string>((r) => (resolveText = r));
	const proposal = new Promise<string | null>((r) => (resolveProposal = r));

	async function* events(): AsyncIterable<ChatEvent> {
		if (wantsEdit) {
			const changeSummary = `Apply the requested change: ${last.slice(0, 140)}`;
			yield { type: 'propose', changeSummary };
			resolveText('');
			resolveProposal(changeSummary);
			return;
		}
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
		resolveProposal(null);
	}

	return { events: events(), text, proposal, mock: true };
}
