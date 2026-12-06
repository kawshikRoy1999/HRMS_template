import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { monthAndYear, paddedDay, parseDateOnly, formatDate } from '../../src/app/core/date-format.ts';
import { readStoredJson, writeStoredJson } from '../../src/app/core/browser-storage.ts';
import { pageCount, pageOffset } from '../../src/app/shared/ui/pagination.ts';
import { matchesOption, normalizeOptions } from '../../src/app/shared/ui/select-options.ts';
import { recordStatusTone } from '../../src/app/shared/ui/status-tone.ts';

test('record statuses carry the same meaning across modules', () => {
  const examples = {
    Active: 'success', Approved: 'success', Present: 'success', Resolved: 'success',
    Pending: 'warning', 'In review': 'warning', 'Late arrival': 'warning', 'Waiting on client': 'warning',
    Declined: 'danger', Rejected: 'danger', Failed: 'danger', Suspended: 'danger',
    Scheduled: 'info', 'On leave': 'info', 'In progress': 'info', Trial: 'info',
    Draft: 'neutral', Disabled: 'neutral', 'Custom status': 'neutral', constructor: 'neutral',
  };
  for (const [label, tone] of Object.entries(examples)) {
    assert.equal(recordStatusTone(` ${label.toUpperCase()} `), tone);
  }
});

test('legacy workspace formatting still uses en-IN and UTC', () => {
  const date = parseDateOnly('2026-01-02');
  assert.equal(date.toISOString(), '2026-01-02T00:00:00.000Z');
  assert.equal(formatDate('2026-01-02'), '2 Jan 2026');
  assert.equal(formatDate('Not supplied'), 'Not supplied');
  assert.equal(paddedDay.format(date), '02 Jan 2026');
  assert.equal(monthAndYear.format(date), 'January 2026');
});

test('page boundaries retain one-based indexing and the feature page sizes', () => {
  assert.equal(pageCount(0, 8), 1);
  assert.equal(pageCount(9, 8), 2);
  assert.equal(pageCount(14, 6), 3);
  assert.equal(pageOffset(1, 8), 0);
  assert.equal(pageOffset(2, 8), 8);
  assert.equal(pageOffset(3, 6), 12);
});

test('dropdown renders string options and preserves mapped values and disabled state', () => {
  const mapped = Object.freeze({ value: 'internal-id', label: 'People Operations', disabled: true });
  const options = normalizeOptions(Object.freeze(['Finance', mapped]));
  assert.deepEqual(options, [{ label: 'Finance', value: 'Finance' }, mapped]);
  assert.equal(matchesOption(mapped, '  OPERATIONS  '), true);
  assert.equal(matchesOption(mapped, 'internal-id'), false);
  assert.equal(matchesOption(mapped, ''), true);
});

test('JSON storage reports errors and leaves fallback selection to callers', () => {
  const memory = new Map();
  const storage = {
    getItem: key => memory.get(key) ?? null,
    setItem: (key, value) => memory.set(key, value),
  };
  assert.equal(readStoredJson('missing', storage), null);
  assert.equal(writeStoredJson('kept-scope', { value: 'Active' }, storage), true);
  assert.deepEqual(readStoredJson('kept-scope', storage), { value: 'Active' });
  memory.set('invalid', '{');
  assert.equal(readStoredJson('invalid', storage), null);
  const exhausted = { setItem: () => { throw new Error('quota'); } };
  assert.equal(writeStoredJson('kept-scope', { value: 'Disabled' }, exhausted), false);
  assert.deepEqual(readStoredJson('kept-scope', storage), { value: 'Active' });
});

test('the showcase reuses shared components and its route loads lazily behind both guards', () => {
  const template = readFileSync(new URL('../../src/app/design-system/design-system.component.html', import.meta.url), 'utf8');
  for (const binding of ['appSelectOptions', 'app-date-picker', 'app-file-picker', 'app-data-table', 'appDialog', 'app-tabs', 'appTooltip', 'app-alert', 'app-chart']) {
    assert.ok(template.includes(binding), `Missing shared example for ${binding}`);
  }
  const routes = readFileSync(new URL('../../src/app/app.routes.ts', import.meta.url), 'utf8');
  assert.match(routes, /path: designSystemPath\.slice\(1\),[\s\S]*?canActivate: \[superAdminGuard, platformOwnerGuard\],[\s\S]*?loadComponent: \(\) => import\('\.\/design-system\//);
});

test('the canonical table supports configured rows and native content', () => {
  const table = readFileSync(new URL('../../src/app/shared/ui/ui-data-table.ts', import.meta.url), 'utf8');
  assert.match(table, /<ng-content select="table"\s*\/>/);
  assert.match(table, /@for \(row of rows\(\); track identify\(row\)\)/);
});
