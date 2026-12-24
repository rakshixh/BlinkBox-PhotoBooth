import assert from 'node:assert/strict';
import test from 'node:test';
import { formatPrintDate, getToday } from '../src/features/booth/dates.js';

test('dates print the chosen calendar day in any time zone', () => {
  assert.equal(formatPrintDate('2026-12-24'), 'DEC 24, 2026');
  assert.equal(formatPrintDate('2024-02-29'), 'FEB 29, 2024');
});

test('today uses the local calendar', () => {
  assert.equal(getToday(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});
