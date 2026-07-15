import type { PreferencesDto } from '$lib/preferences/types';
import type { Locale } from '$lib/i18n/locales';
import {
	allergiesSchema,
	dietaryValue,
	languageValue,
	timeBudgetValue,
	type PreferencesInput
} from '$lib/schemas/preferences';
import { db } from '../db';

function toDto(row: {
	dietary: string | null;
	allergies: unknown;
	householdSize: number | null;
	timeBudget: string | null;
	language: string | null;
}): PreferencesDto {
	return {
		dietary: dietaryValue.parse(row.dietary),
		allergies: allergiesSchema.parse(row.allergies ?? []),
		householdSize: row.householdSize,
		timeBudget: timeBudgetValue.parse(row.timeBudget),
		language: languageValue.parse(row.language)
	};
}

export async function getForUser(userId: string): Promise<PreferencesDto | null> {
	const row = await db.orm.public.UserPreferences.where((p) => p.userId.eq(userId)).first();
	return row ? toDto(row) : null;
}

// Update the row if it exists, otherwise create it; scoped to userId throughout.
// `.update()` returns null when nothing matched (the "no row yet" signal), so we
// try the update first and fall back to create. Both branches return the
// persisted row — we never fabricate a DTO from unsaved input.
export async function upsertForUser(
	userId: string,
	input: PreferencesInput
): Promise<PreferencesDto> {
	// `language` is intentionally absent: it's owned by `setLanguageForUser`. Updating
	// only these fields leaves an existing language choice intact (the preferences form
	// never carries language, so writing it here would null it out).
	const values = {
		dietary: input.dietary ?? null,
		allergies: input.allergies,
		householdSize: input.householdSize ?? null,
		timeBudget: input.timeBudget ?? null
	};

	const updated = await db.orm.public.UserPreferences.where((p) => p.userId.eq(userId)).update(values);
	if (updated) return toDto(updated);

	const created = await db.orm.public.UserPreferences.create({
		id: crypto.randomUUID(),
		userId,
		...values,
		language: null // a brand-new row has no language yet; the toggle sets it later
	});
	return toDto(created);
}

// Update ONLY the language column, leaving the other preferences untouched. The
// language toggle lives apart from the preferences form, so it must not go through
// `upsertForUser` (which rewrites every field from its input and would wipe
// dietary/allergies/etc.). Creates a minimal row if the user has none yet.
export async function setLanguageForUser(userId: string, language: Locale): Promise<void> {
	const updated = await db.orm.public.UserPreferences.where((p) => p.userId.eq(userId)).update({
		language
	});
	if (updated) return;

	await db.orm.public.UserPreferences.create({
		id: crypto.randomUUID(),
		userId,
		dietary: null,
		allergies: [],
		householdSize: null,
		timeBudget: null,
		language
	});
}
