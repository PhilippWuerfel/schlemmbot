import type { PreferencesDto, Dietary, TimeBudget } from '$lib/preferences/types';
import { allergiesSchema, type PreferencesInput } from '$lib/schemas/preferences';
import { db } from '../db';

function toDto(row: {
	dietary: string | null;
	allergies: unknown;
	householdSize: number | null;
	timeBudget: string | null;
}): PreferencesDto {
	return {
		dietary: (row.dietary as Dietary | null) ?? null,
		allergies: allergiesSchema.parse(row.allergies ?? []),
		householdSize: row.householdSize,
		timeBudget: (row.timeBudget as TimeBudget | null) ?? null
	};
}

export async function getForUser(userId: string): Promise<PreferencesDto | null> {
	const row = await db.orm.UserPreferences.where((p) => p.userId.eq(userId)).first();
	return row ? toDto(row) : null;
}

/**
 * Create the user's preferences row if absent, otherwise update it. Scoped to
 * `userId` throughout — a user only ever reaches their own row.
 */
export async function upsertForUser(
	userId: string,
	input: PreferencesInput
): Promise<PreferencesDto> {
	const values = {
		dietary: input.dietary ?? null,
		allergies: input.allergies,
		householdSize: input.householdSize ?? null,
		timeBudget: input.timeBudget ?? null
	};

	const existing = await db.orm.UserPreferences.where((p) => p.userId.eq(userId)).first();
	const row = existing
		? await db.orm.UserPreferences.where((p) => p.userId.eq(userId)).update(values)
		: await db.orm.UserPreferences.create({
				id: crypto.randomUUID(),
				userId,
				...values
			});
	return toDto(row ?? { ...values });
}
