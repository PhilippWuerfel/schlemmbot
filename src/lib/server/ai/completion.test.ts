/// <reference types="bun" />

import { describe, expect, test } from 'bun:test';
import { assertSuccessfulFinish } from './completion';

describe('AI completion state', () => {
	test('accepts a normal stop', () => {
		expect(() => assertSuccessfulFinish('stop', 'Chat')).not.toThrow();
	});

	test('rejects truncated, filtered, errored, and other completion states', () => {
		for (const reason of ['length', 'content-filter', 'error', 'tool-calls', 'other']) {
			expect(() => assertSuccessfulFinish(reason, 'Chat')).toThrow(`finish reason: ${reason}`);
		}
	});
});
