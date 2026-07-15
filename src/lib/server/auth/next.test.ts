/// <reference types="bun" />

import { describe, expect, test } from 'bun:test';
import { safeNextPath } from './next';

describe('safeNextPath', () => {
	test('preserves valid internal paths', () => expect(safeNextPath('/s/token?from=share#recipe')).toBe('/s/token?from=share#recipe'));
	test('falls back for unsafe or malformed paths', () => {
		for (const target of [null, 'https://evil.test', '//evil.test', '/\\evil.test', '/%', 'recipes']) expect(safeNextPath(target)).toBe('/recipes');
	});
});
