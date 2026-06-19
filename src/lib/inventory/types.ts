export type InventoryItemDto = {
	id: string;
	name: string;
	quantity: number | null;
	unit: string | null;
};

export type Confidence = 'high' | 'medium' | 'low';

/**
 * Client-side mirror of the scan endpoint's JSON wire shape (ADR 0011). Declared
 * here rather than imported from `$lib/server/ai/*` so client code never reaches
 * across the SvelteKit server boundary; the endpoint guarantees the same shape.
 */
export type DetectedItem = { name: string; count: number | null; confidence: Confidence };
export type ScanResult = { items: DetectedItem[]; mock: boolean };

/** One editable row on the scan review screen (quantity is a raw string until parsed). */
export type ReviewRow = {
	key: string;
	name: string;
	quantity: string;
	unit: string;
	confidence: Confidence;
};
