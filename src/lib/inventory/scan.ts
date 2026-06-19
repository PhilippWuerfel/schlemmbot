import type { InventoryItemInput } from '$lib/schemas/inventory';
import type { Confidence, DetectedItem, ReviewRow, ScanResult } from './types';

// Anthropic's vision models cap a single image tile at 1568 px on the long edge;
// anything larger is downscaled server-side anyway. Doing it in the browser first
// means a smaller upload, fewer tokens, and less of the user's home photo in flight.
const MAX_EDGE = 1568;
const JPEG_QUALITY = 0.85;

/**
 * Downscale a chosen photo to ≤ MAX_EDGE on the long edge and re-encode as JPEG via
 * a canvas. Re-encoding also strips EXIF (GPS, device) — a privacy win — while
 * `imageOrientation: 'from-image'` bakes in the camera's rotation so the model sees
 * the photo upright. Falls back to the original file if the canvas is unavailable.
 */
export async function downscaleImage(file: File): Promise<Blob> {
	const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
	try {
		const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
		const width = Math.round(bitmap.width * scale);
		const height = Math.round(bitmap.height * scale);

		const canvas = document.createElement('canvas');
		canvas.width = width;
		canvas.height = height;
		const ctx = canvas.getContext('2d');
		if (!ctx) return file;
		ctx.drawImage(bitmap, 0, 0, width, height);

		const blob = await new Promise<Blob | null>((resolve) =>
			canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY)
		);
		return blob ?? file;
	} finally {
		bitmap.close();
	}
}

/**
 * Downscale then POST the photo to the scan endpoint, returning the detected
 * candidates. Throws on a non-2xx response so the caller can show an inline error.
 * The image is never stored — the server processes it in memory and discards it.
 */
export async function scanImage(file: File): Promise<ScanResult> {
	const image = await downscaleImage(file);
	const body = new FormData();
	body.append('image', image, 'fridge.jpg');

	const res = await fetch('/inventory/scan', { method: 'POST', body });
	if (!res.ok) throw new Error(`scan failed: ${res.status}`);
	return res.json();
}

// --- Review-screen logic (pure, unit-tested) -------------------------------------

const CONFIDENCE_RANK: Record<Confidence, number> = { high: 0, medium: 1, low: 2 };

/**
 * Turn detected candidates into editable review rows. A discrete `count` (e.g. 6 eggs)
 * pre-fills the quantity with the countable unit; loose food has no count, so quantity
 * stays empty for the user (the model never weighs it). Low-confidence rows sort last
 * so the shakiest reads land at the bottom of the list.
 */
export function buildReviewRows(items: DetectedItem[]): ReviewRow[] {
	return items
		.map((item, index) => ({
			key: `${index}`,
			name: item.name,
			quantity: item.count != null ? String(item.count) : '',
			unit: item.count != null ? 'Stück' : '',
			confidence: item.confidence
		}))
		.sort((a, b) => CONFIDENCE_RANK[a.confidence] - CONFIDENCE_RANK[b.confidence]);
}

/** Accept a comma decimal (de-DE) and reject non-numeric/negative input; empty → null. */
export function parseQuantity(raw: string): number | null {
	const s = raw.trim();
	if (!s) return null;
	const n = Number(s.replace(',', '.'));
	return Number.isFinite(n) && n >= 0 ? n : null;
}

/**
 * Map confirmed rows to the same per-item shape the typed flow saves; rows with a
 * blank name are dropped so "Add all" never writes an empty item.
 */
export function toInventoryItems(rows: ReviewRow[]): InventoryItemInput[] {
	return rows
		.map((r) => ({
			name: r.name.trim(),
			quantity: parseQuantity(r.quantity),
			unit: r.unit.trim() || null
		}))
		.filter((r) => r.name.length > 0);
}
