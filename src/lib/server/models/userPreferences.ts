import type { PreferencesDto } from '$lib/preferences/types';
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
	const row = await db.orm.UserPreferences.where((p) => p.userId.eq(userId)).first();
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
	const values = {
		dietary: input.dietary ?? null,
		allergies: input.allergies,
		householdSize: input.householdSize ?? null,
		timeBudget: input.timeBudget ?? null,
		language: input.language ?? null
	};

	const updated = await db.orm.UserPreferences.where((p) => p.userId.eq(userId)).update(values);
	if (updated) return toDto(updated);

	const created = await db.orm.UserPreferences.create({
		id: crypto.randomUUID(),
		userId,
		...values
	});
	return toDto(created);
}
