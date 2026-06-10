/// <reference types="bun" />
// Pure-function tests for the bilingual ingredient-line parser. No DB, no
// framework. Run: `bun test src/lib/inventory/parse.test.ts`.

import { describe, test, expect } from 'bun:test';
import { parse } from './parse';

describe('parse — quantity + unit + name', () => {
	test('German: "2 EL Olivenöl"', () => {
		expect(parse('2 EL Olivenöl')).toEqual({ quantity: 2, unit: 'EL', name: 'Olivenöl' });
	});

	test('German comma decimal: "1,5 kg Mehl"', () => {
		expect(parse('1,5 kg Mehl')).toEqual({ quantity: 1.5, unit: 'kg', name: 'Mehl' });
	});

	test('English: "500 g tomatoes"', () => {
		expect(parse('500 g tomatoes')).toEqual({ quantity: 500, unit: 'g', name: 'tomatoes' });
	});

	test('English: "2 tbsp olive oil" → canonical EL', () => {
		expect(parse('2 tbsp olive oil')).toEqual({ quantity: 2, unit: 'EL', name: 'olive oil' });
	});

	test('quantity, no unit: "3 Tomaten"', () => {
		expect(parse('3 Tomaten')).toEqual({ quantity: 3, unit: null, name: 'Tomaten' });
	});

	test('name only (no leading quantity): "Milch"', () => {
		expect(parse('Milch')).toEqual({ quantity: null, unit: null, name: 'Milch' });
	});

	test('alias normalization: "2 Esslöffel Öl" → EL', () => {
		expect(parse('2 Esslöffel Öl')).toEqual({ quantity: 2, unit: 'EL', name: 'Öl' });
	});

	test('a leading non-number stays name-led: "tomatoes 500g"', () => {
		expect(parse('tomatoes 500g')).toEqual({
			quantity: null,
			unit: null,
			name: 'tomatoes 500g'
		});
	});
});

describe('parse — number/unit edge cases', () => {
	test('dot decimal: "2.5 l Wasser"', () => {
		expect(parse('2.5 l Wasser')).toEqual({ quantity: 2.5, unit: 'l', name: 'Wasser' });
	});

	test('simple fraction: "1/2 TL Salz"', () => {
		expect(parse('1/2 TL Salz')).toEqual({ quantity: 0.5, unit: 'TL', name: 'Salz' });
	});

	test('unicode fraction: "½ Becher Reis"', () => {
		expect(parse('½ Becher Reis')).toEqual({ quantity: 0.5, unit: 'Becher', name: 'Reis' });
	});

	test('range takes the first number: "2-3 Stück Zwiebeln"', () => {
		expect(parse('2-3 Stück Zwiebeln')).toEqual({
			quantity: 2,
			unit: 'Stück',
			name: 'Zwiebeln'
		});
	});

	test('glued number+unit: "500g Mehl"', () => {
		expect(parse('500g Mehl')).toEqual({ quantity: 500, unit: 'g', name: 'Mehl' });
	});

	test('a unit word with no preceding quantity is part of the name: "Esslöffel"', () => {
		expect(parse('Esslöffel')).toEqual({ quantity: null, unit: null, name: 'Esslöffel' });
	});

	test('quantity then unit then empty name: "2 EL"', () => {
		expect(parse('2 EL')).toEqual({ quantity: 2, unit: 'EL', name: '' });
	});

	test('plural alias: "3 Dosen Tomaten" → Dose', () => {
		expect(parse('3 Dosen Tomaten')).toEqual({ quantity: 3, unit: 'Dose', name: 'Tomaten' });
	});

	test('empty input', () => {
		expect(parse('   ')).toEqual({ quantity: null, unit: null, name: '' });
	});

	test('whitespace is normalized around the quantity: "  4   Stück  Eier "', () => {
		expect(parse('  4   Stück  Eier ')).toEqual({ quantity: 4, unit: 'Stück', name: 'Eier' });
	});
});
