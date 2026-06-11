export type ParsedIngredient = {
	quantity: number | null;
	unit: string | null;
	name: string;
};

type UnitEntry = { canonical: string; aliases: readonly string[] };

// Canonical tokens match what the app already stores (g, ml, Stück, EL, TL, …).
// Aliases are bilingual (de + en) and matched case-insensitively.
const UNIT_TABLE: readonly UnitEntry[] = [
	{ canonical: 'g', aliases: ['g', 'gr', 'gramm', 'gram', 'grams'] },
	{ canonical: 'kg', aliases: ['kg', 'kilo', 'kilos', 'kilogramm', 'kilogram', 'kilograms'] },
	{ canonical: 'mg', aliases: ['mg', 'milligramm', 'milligram', 'milligrams'] },
	{ canonical: 'ml', aliases: ['ml', 'milliliter', 'millilitre', 'milliliters', 'millilitres'] },
	{ canonical: 'l', aliases: ['l', 'liter', 'litre', 'liters', 'litres'] },
	{ canonical: 'EL', aliases: ['el', 'esslöffel', 'essloeffel', 'tbsp', 'tablespoon', 'tablespoons'] },
	{ canonical: 'TL', aliases: ['tl', 'teelöffel', 'teeloeffel', 'tsp', 'teaspoon', 'teaspoons'] },
	{
		canonical: 'Stück',
		aliases: ['stück', 'stücke', 'stueck', 'stk', 'pc', 'pcs', 'piece', 'pieces']
	},
	{ canonical: 'Prise', aliases: ['prise', 'prisen', 'pinch', 'pinches'] },
	{ canonical: 'Bund', aliases: ['bund', 'bunch', 'bunches'] },
	{ canonical: 'Becher', aliases: ['becher', 'cup', 'cups'] },
	{ canonical: 'Dose', aliases: ['dose', 'dosen', 'can', 'cans', 'tin', 'tins'] },
	{
		canonical: 'Packung',
		aliases: ['packung', 'packungen', 'pck', 'pack', 'packs', 'päckchen', 'paeckchen']
	},
	{ canonical: 'Scheibe', aliases: ['scheibe', 'scheiben', 'slice', 'slices'] }
];

const UNIT_LOOKUP: ReadonlyMap<string, string> = new Map(
	UNIT_TABLE.flatMap((entry) => entry.aliases.map((alias) => [alias, entry.canonical] as const))
);

const UNICODE_FRACTIONS: Readonly<Record<string, number>> = {
	'½': 0.5,
	'⅓': 1 / 3,
	'⅔': 2 / 3,
	'¼': 0.25,
	'¾': 0.75,
	'⅕': 0.2,
	'⅖': 0.4,
	'⅗': 0.6,
	'⅘': 0.8,
	'⅙': 1 / 6,
	'⅚': 5 / 6,
	'⅛': 0.125,
	'⅜': 0.375,
	'⅝': 0.625,
	'⅞': 0.875
};

// A leading quantity: a simple fraction (1/2), a unicode fraction (½), or a
// decimal with a dot or comma separator — optionally the low end of a range
// (2-3 → 2). Anchored at the start; capture group 1 is the value we keep.
const QUANTITY_RE = new RegExp(
	'^(' +
		'\\d+\\/\\d+' + // 1/2
		'|[' +
		Object.keys(UNICODE_FRACTIONS).join('') + // ½ ⅓ …
		']' +
		'|\\d+(?:[.,]\\d+)?' + // 500 or 1,5 or 2.5
		')(?:\\s*[-–—]\\s*\\d+(?:[.,]\\d+)?)?' // optional range tail
);

function parseQuantityToken(token: string): number | null {
	if (token in UNICODE_FRACTIONS) return UNICODE_FRACTIONS[token];
	const fraction = token.match(/^(\d+)\/(\d+)$/);
	if (fraction) {
		const den = Number(fraction[2]);
		return den === 0 ? null : Number(fraction[1]) / den;
	}
	const value = Number(token.replace(',', '.'));
	return Number.isFinite(value) ? value : null;
}

function lookupUnit(token: string): string | null {
	const normalized = token.toLowerCase().replace(/[.,;:]+$/, '');
	return UNIT_LOOKUP.get(normalized) ?? null;
}

/**
 * Split a free-text pantry entry into quantity, unit, and name. Bilingual
 * (de + en) units and de-DE comma decimals. A token is only treated as a unit
 * when a quantity precedes it; if the input doesn't start with a quantity, the
 * whole string is the name (`Milch` → name only, `tomatoes 500g` → name-led).
 */
export function parse(input: string): ParsedIngredient {
	const trimmed = input.trim();
	if (!trimmed) return { quantity: null, unit: null, name: '' };

	const qtyMatch = trimmed.match(QUANTITY_RE);
	const quantity = qtyMatch ? parseQuantityToken(qtyMatch[1]) : null;
	if (!qtyMatch || quantity === null) {
		return { quantity: null, unit: null, name: trimmed };
	}

	let rest = trimmed.slice(qtyMatch[0].length).trim();

	let unit: string | null = null;
	const spaceIdx = rest.search(/\s/);
	const firstToken = spaceIdx === -1 ? rest : rest.slice(0, spaceIdx);
	const canonical = firstToken ? lookupUnit(firstToken) : null;
	if (canonical) {
		unit = canonical;
		rest = spaceIdx === -1 ? '' : rest.slice(spaceIdx).trim();
	}

	return { quantity, unit, name: rest };
}
