import type { InventoryItemInput } from '$lib/schemas/inventory';
import type { Confidence, DetectedItem, ReviewRow, ScanResult } from './types';

// Keep the complete frame while avoiding pixels the vision provider would downscale.
// The byte cap controls transport; decoded dimensions are what primarily control tokens.
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_EDGE = 1568;
const MAX_PIXELS = 1_150_000;
const JPEG_QUALITIES = [0.82, 0.75, 0.68];
const RESIZE_SCALES = [1, 0.85, 0.7];
const SAFE_ORIGINAL_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function fitImageDimensions(width: number, height: number) {
	if (width <= 0 || height <= 0) throw new Error('Invalid image dimensions.');

	const scale = Math.min(
		1,
		MAX_EDGE / Math.max(width, height),
		Math.sqrt(MAX_PIXELS / (width * height))
	);

	return {
		width: Math.max(1, Math.floor(width * scale)),
		height: Math.max(1, Math.floor(height * scale))
	};
}

function encodeJpeg(canvas: HTMLCanvasElement, quality: number) {
	return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

/**
 * Downscale a chosen photo without cropping, then re-encode it as a bounded JPEG.
 * Re-encoding also strips EXIF (GPS, device), while `imageOrientation: 'from-image'`
 * bakes in the camera's rotation. If canvas encoding is unavailable, the original is
 * accepted only when it already satisfies the same dimensions and byte limit.
 */
export async function downscaleImage(file: File): Promise<Blob> {
	const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
	try {
		const target = fitImageDimensions(bitmap.width, bitmap.height);
		const originalIsSafe =
			target.width === bitmap.width &&
			target.height === bitmap.height &&
			file.size <= MAX_IMAGE_BYTES &&
			SAFE_ORIGINAL_TYPES.has(file.type);

		const canvas = document.createElement('canvas');
		const ctx = canvas.getContext('2d');
		if (!ctx) {
			if (originalIsSafe) return file;
			throw new Error('This browser could not prepare the image for upload.');
		}

		for (const resizeScale of RESIZE_SCALES) {
			canvas.width = Math.max(1, Math.floor(target.width * resizeScale));
			canvas.height = Math.max(1, Math.floor(target.height * resizeScale));
			ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

			for (const quality of JPEG_QUALITIES) {
				const blob = await encodeJpeg(canvas, quality);
				if (blob && blob.size <= MAX_IMAGE_BYTES) return blob;
			}
		}

		if (originalIsSafe) return file;
		throw new Error('The image could not be compressed enough for upload.');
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
export function buildReviewRows(items: DetectedItem[], countUnit: string): ReviewRow[] {
	return items
		.map((item, index) => ({
			key: `${index}`,
			name: item.name,
			quantity: item.count != null ? String(item.count) : '',
			unit: item.count != null ? countUnit : '',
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

/** A blank quantity is intentional; any non-blank quantity must parse before saving. */
export function isValidQuantity(raw: string): boolean {
	return raw.trim() === '' || parseQuantity(raw) !== null;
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
