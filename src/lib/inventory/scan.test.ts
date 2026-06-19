/// <reference types="bun" />
// Pure logic of the fridge-photo review screen (no DOM, no network): how detected
// candidates become editable rows, and how confirmed rows map to savable items.

import { describe, test, expect } from 'bun:test';
import { buildReviewRows, parseQuantity, toInventoryItems } from './scan';
import type { DetectedItem, ReviewRow } from './types';

const detected: DetectedItem[] = [
	{ name: 'Karotten', count: null, confidence: 'low' },
	{ name: 'Eier', count: 6, confidence: 'high' },
	{ name: 'Nudeln', count: null, confidence: 'medium' }
];

describe('buildReviewRows — candidates become editable rows', () => {
	const rows = buildReviewRows(detected);

	test('a discrete count pre-fills quantity + countable unit', () => {
		const eggs = rows.find((r) => r.name === 'Eier')!;
		expect(eggs.quantity).toBe('6');
		expect(eggs.unit).toBe('Stück');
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
