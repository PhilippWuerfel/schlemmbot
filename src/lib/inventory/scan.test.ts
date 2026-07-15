/// <reference types="bun" />
// Pure logic of the fridge-photo review screen (no DOM, no network): how detected
// candidates become editable rows, and how confirmed rows map to savable items.

import { afterEach, describe, test, expect } from 'bun:test';
import {
	buildReviewRows,
	downscaleImage,
	fitImageDimensions,
	isValidQuantity,
	MAX_IMAGE_BYTES,
	parseQuantity,
	toInventoryItems
} from './scan';
import type { DetectedItem, ReviewRow } from './types';

const detected: DetectedItem[] = [
	{ name: 'Karotten', count: null, confidence: 'low' },
	{ name: 'Eier', count: 6, confidence: 'high' },
	{ name: 'Nudeln', count: null, confidence: 'medium' }
];

const originalCreateImageBitmap = Object.getOwnPropertyDescriptor(globalThis, 'createImageBitmap');
const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');

afterEach(() => {
	if (originalCreateImageBitmap) {
		Object.defineProperty(globalThis, 'createImageBitmap', originalCreateImageBitmap);
	} else {
		delete (globalThis as { createImageBitmap?: unknown }).createImageBitmap;
	}
	if (originalDocument) {
		Object.defineProperty(globalThis, 'document', originalDocument);
	} else {
		delete (globalThis as { document?: unknown }).document;
	}
});

function installImageBrowser(encodedSizes: number[]) {
	const qualities: number[] = [];
	const drawSizes: Array<[number, number]> = [];
	let closed = false;
	const canvas = {
		width: 0,
		height: 0,
		getContext: () => ({
			drawImage: () => drawSizes.push([canvas.width, canvas.height])
		}),
		toBlob: (resolve: (blob: Blob) => void, _type: string, quality: number) => {
			qualities.push(quality);
			const size = encodedSizes.shift() ?? MAX_IMAGE_BYTES + 1;
			resolve(new Blob([new Uint8Array(size)], { type: 'image/jpeg' }));
		}
	};

	Object.defineProperty(globalThis, 'createImageBitmap', {
		configurable: true,
		value: async () => ({ width: 4032, height: 3024, close: () => (closed = true) })
	});
	Object.defineProperty(globalThis, 'document', {
		configurable: true,
		value: { createElement: () => canvas }
	});

	return { canvas, qualities, drawSizes, wasClosed: () => closed };
}

describe('fitImageDimensions — complete frame within vision limits', () => {
	test('downscales a phone photo without changing its aspect ratio', () => {
		const result = fitImageDimensions(4032, 3024);

		expect(result).toEqual({ width: 1238, height: 928 });
		expect(result.width * result.height).toBeLessThanOrEqual(1_150_000);
		expect(result.width / result.height).toBeCloseTo(4 / 3, 2);
	});

	test('keeps an image that already fits', () => {
		expect(fitImageDimensions(1000, 750)).toEqual({ width: 1000, height: 750 });
	});

	test('also enforces the longest edge for panoramic images', () => {
		expect(fitImageDimensions(4000, 1000)).toEqual({ width: 1568, height: 392 });
	});
});

describe('downscaleImage — bounded browser upload', () => {
	test('retries JPEG quality until the result is at most 2 MiB', async () => {
		const browser = installImageBrowser([MAX_IMAGE_BYTES + 1, 400_000]);
		const result = await downscaleImage(
			new File([new Uint8Array(32)], 'phone.jpg', { type: 'image/jpeg' })
		);

		expect(result.size).toBe(400_000);
		expect(browser.qualities).toEqual([0.82, 0.75]);
		expect(browser.drawSizes).toEqual([[1238, 928]]);
		expect(browser.wasClosed()).toBe(true);
	});

	test('reduces dimensions before rejecting an image that cannot meet the byte cap', async () => {
		const browser = installImageBrowser(Array(9).fill(MAX_IMAGE_BYTES + 1));
		const image = new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], 'phone.jpg', {
			type: 'image/jpeg'
		});

		await expect(downscaleImage(image)).rejects.toThrow('could not be compressed');
		expect(browser.drawSizes).toEqual([
			[1238, 928],
			[1052, 788],
			[866, 649]
		]);
		expect(browser.wasClosed()).toBe(true);
	});
});

describe('buildReviewRows — candidates become editable rows', () => {
	const rows = buildReviewRows(detected, 'pieces');

	test('a discrete count pre-fills quantity + countable unit', () => {
		const eggs = rows.find((r) => r.name === 'Eier')!;
		expect(eggs.quantity).toBe('6');
		expect(eggs.unit).toBe('pieces');
	});

	test('loose food (no count) gets an empty quantity', () => {
		const carrots = rows.find((r) => r.name === 'Karotten')!;
		expect(carrots.quantity).toBe('');
		expect(carrots.unit).toBe('');
	});

	test('low-confidence rows sort last', () => {
		expect(rows.at(-1)!.confidence).toBe('low');
		expect(rows[0].confidence).toBe('high');
	});
});

describe('parseQuantity — de-DE comma + guards', () => {
	test('accepts a comma decimal, rejects junk, treats empty as null', () => {
		expect(parseQuantity('1,5')).toBe(1.5);
		expect(parseQuantity('200')).toBe(200);
		expect(parseQuantity('')).toBeNull();
		expect(parseQuantity('abc')).toBeNull();
		expect(parseQuantity('-3')).toBeNull();
	});
});

describe('isValidQuantity — blank or a nonnegative number', () => {
	test('allows blank and valid decimal input but rejects invalid nonempty input', () => {
		expect(isValidQuantity('')).toBe(true);
		expect(isValidQuantity('  ')).toBe(true);
		expect(isValidQuantity('1,5')).toBe(true);
		expect(isValidQuantity('abc')).toBe(false);
		expect(isValidQuantity('-3')).toBe(false);
	});
});

describe('toInventoryItems — confirmed rows become savable items', () => {
	test('drops blank-name rows and nulls an empty unit', () => {
		const rows: ReviewRow[] = [
			{ key: '0', name: 'Eier', quantity: '6', unit: 'Stück', confidence: 'high' },
			{ key: '1', name: '  ', quantity: '1', unit: 'g', confidence: 'low' },
			{ key: '2', name: 'Milch', quantity: '', unit: '', confidence: 'medium' }
		];
		const items = toInventoryItems(rows);
		expect(items).toEqual([
			{ name: 'Eier', quantity: 6, unit: 'Stück' },
			{ name: 'Milch', quantity: null, unit: null }
		]);
	});
});
