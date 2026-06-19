import { error, json, type RequestHandler } from '@sveltejs/kit';
import { requireUser } from '$lib/server/auth/requireUser';
import { resolveAiLocale } from '$lib/i18n/locales';
import { extractIngredients } from '$lib/server/ai/vision';
import { getForUser } from '$lib/server/models/userPreferences';
import { checkCooldown } from '$lib/server/throttle';

/**
 * Fridge-photo ingredient scan (ADR 0011). Binary input belongs on an endpoint, not a
 * remote-function command, so the photo is posted as multipart/form-data here. Same
 * AI server boundary as the recipe/chat surfaces: requireUser → validate (size + MIME)
 * → AI service → return candidates. The image is held only for the model call and is
 * **never written to disk or the DB**; the response is candidate names the user
 * confirms (the write happens later through the owner-scoped `addInventoryItems`).
 *
 * A provider/parse failure maps to a clean 503. With no API key the vision service
 * returns a canned list flagged `mock: true`, so this runs end-to-end offline.
 */

// The image call is the most expensive AI path; bound the payload. The client
// downscales to ≤ 1568 px first, so a real photo is well under this.
const MAX_BYTES = 8 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

// Per-user cooldown between scans — the vision call is the priciest path, and the
// endpoint is otherwise unmetered. Checked only after validation, so a malformed
// request never burns a legit user's slot.
const SCAN_COOLDOWN_MS = 10_000;

export const POST: RequestHandler = async ({ request, locals }) => {
	const userId = requireUser().id;

	const form = await request.formData().catch(() => null);
	const image = form?.get('image');
	if (!(image instanceof File)) error(400, 'No image provided.');
	if (!ALLOWED_TYPES.has(image.type)) error(415, 'Unsupported image type. Use JPEG, PNG, or WebP.');
	if (image.size > MAX_BYTES) error(413, 'Image too large.');

	if (!checkCooldown(`scan:${userId}`, SCAN_COOLDOWN_MS)) {
		error(429, 'You are scanning too quickly. Please wait a moment and try again.');
	}

	const prefs = await getForUser(userId);
	const locale = resolveAiLocale(prefs, locals.locale);

	const bytes = new Uint8Array(await image.arrayBuffer());

	try {
		const result = await extractIngredients(bytes, locale, image.type);
		return json(result);
	} catch {
		error(503, 'Ingredient scan is temporarily unavailable. Please try again.');
	}
};
