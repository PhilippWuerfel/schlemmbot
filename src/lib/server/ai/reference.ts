import reference from './data/phd-reference-values.json' with { type: 'json' };

type FoodGroup = {
	name: string;
	reference_g_per_day: number;
	range_min_g: number | null;
	range_max_g: number | null;
	range_note: string | null;
	category: string;
};

type Reference = {
	source: string;
	citation: string;
	energy_target_kcal: number;
	food_groups: FoodGroup[];
	sodium: { max_g_per_day: number; note: string };
};

const data = reference as Reference;

function formatGroup(group: FoodGroup): string {
	const range =
		group.range_min_g != null && group.range_max_g != null
			? ` (range ${group.range_min_g}-${group.range_max_g} g)`
			: group.range_note
				? ` (${group.range_note})`
				: '';
	return `- ${group.name} [${group.category}]: ~${group.reference_g_per_day} g/day${range}`;
}

/**
 * Frozen, byte-stable description of the EAT-Lancet planetary health diet for use
 * as the grounding prefix of the AI system prompt. Built once at module init from
 * the static reference data — never interpolate anything dynamic (a date, the user)
 * into it, so it stays a cacheable prompt prefix.
 */
export const phdSummary = [
	`Planetary Health Diet reference (${data.source}).`,
	`Daily energy basis: ~${data.energy_target_kcal} kcal. Reference intakes per food group:`,
	...data.food_groups.map(formatGroup),
	`- Sodium: max ${data.sodium.max_g_per_day} g/day.`,
	`These are population reference intakes: plant-forward, with animal-sourced foods limited.`,
	`Source: ${data.citation}`
].join('\n');
