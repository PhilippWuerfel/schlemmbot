/**
 * Join a numeric amount and its unit into a display string, skipping blanks.
 * Shared by the inventory list (quantity + unit) and recipe detail
 * (ingredient amount + unit) so the formatting stays consistent.
 */
export function formatQuantity(
	amount: number | null | undefined,
	unit: string | null | undefined
): string {
	return [amount, unit].filter((v) => v != null && v !== '').join(' ');
}
