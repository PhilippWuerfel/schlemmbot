import { anthropic } from '@ai-sdk/anthropic';
import { env } from '$env/dynamic/private';

/**
 * The ONE place that names a vendor. Everything else in src/lib/server/ai is
 * provider-neutral (generateText / streamText with an Output schema + Zod). To
 * switch providers, change this import + module (e.g. `@ai-sdk/openai` →
 * `openai(...)`) and the env keys; no other file imports a provider package.
 *
 * Two models, split by use case: recipe generation/edit-proposals run a stronger
 * model; the multi-turn per-recipe chat runs a cheaper/faster one (cost matters
 * more there). Both are env-overridable.
 */
export const recipeModel = anthropic(env.AI_RECIPE_MODEL || 'claude-sonnet-4-6');
export const chatModel = anthropic(env.AI_CHAT_MODEL || 'claude-haiku-4-5');

/**
 * Fridge-photo ingredient scan (ADR 0011). Haiku is the cost/latency tier for a
 * single extraction; the human confirm step absorbs its lower ceiling on cluttered
 * photos. Env-overridable to Sonnet (or another provider's vision model).
 */
export const visionModel = anthropic(env.AI_VISION_MODEL || 'claude-haiku-4-5');

/** No key → the service falls back to mock recipes, keeping dev/agent mode offline. */
export const hasApiKey = Boolean(env.ANTHROPIC_API_KEY);
