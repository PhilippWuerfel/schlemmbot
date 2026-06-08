import { anthropic } from '@ai-sdk/anthropic';
import { env } from '$env/dynamic/private';

/**
 * The ONE place that names a vendor. Everything else in src/lib/server/ai is
 * provider-neutral (generateObject + a Zod schema). To switch providers, change
 * this import + module (e.g. `@ai-sdk/openai` → `openai(...)`) and the env key;
 * no other file imports a provider package.
 */
export const recipeModel = anthropic(env.AI_MODEL || 'claude-sonnet-4-6');

/** No key → the service falls back to mock recipes, keeping dev/agent mode offline. */
export const hasApiKey = Boolean(env.ANTHROPIC_API_KEY);
