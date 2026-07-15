import { generateText, Output } from 'ai';
import { buildVisionSystem, buildVisionUser } from './prompt';
import { mockDetectedIngredients } from './mock';
import { hasApiKey, visionModel } from './provider';
import { detectedIngredientsSchema } from './schema';
import type { DetectionResult } from './types';
import type { Locale } from '$lib/i18n/locales';

/**
 * Detect candidate food items in a fridge photo (ADR 0011). Provider-agnostic: the
 * only vendor value is `visionModel` from provider.ts. Unlike the recipe/chat paths
 * this is NON-streaming — a single small JSON list, not a progressive UI — so it uses
 * `generateText` + `Output.object` and resolves once. The image is passed as a user
 * image part and is held only for this call; nothing is persisted here.
 *
 * No key → canned items flagged `mock: true`, so dev/agent mode and CI run offline.
 * A provider/parse failure throws and is mapped to a clean 503 at the endpoint.
 */
export async function extractIngredients(
	image: Uint8Array,
	locale: Locale,
	mediaType = 'image/jpeg'
): Promise<DetectionResult> {
	if (!hasApiKey) return mockDetectedIngredients(locale);

	const result = await generateText({
		model: visionModel,
		output: Output.object({ schema: detectedIngredientsSchema }),
		system: buildVisionSystem(),
		messages: [
			{
				role: 'user',
				content: [
					{ type: 'text', text: buildVisionUser(locale) },
					{ type: 'image', image, mediaType }
				]
			}
		]
	});

	return { items: result.output.items, mock: false };
}
