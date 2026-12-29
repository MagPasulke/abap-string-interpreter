import assert from 'node:assert/strict';
import { test } from 'node:test';
import { combined, validateRun, validateUnit } from './mutation-results.mjs';

test('count each mutant once, preserving coverage and exceptional outcomes', () => {
  for (const [unit, icf, expected] of [
    ['Killed', 'NotRun', 'Killed'], ['Killed', 'Killed', 'Killed'],
    ['Survived', 'Killed', 'Killed'], ['NoCoverage', 'Killed', 'Killed'],
    ['Survived', 'NoCoverage', 'Survived'], ['NoCoverage', 'Survived', 'Survived'],
    ['Survived', 'Survived', 'Survived'], ['NoCoverage', 'NoCoverage', 'NoCoverage'],
    ['CompileError', 'NotRun', 'CompileError'], ['Timeout', 'Survived', 'Timeout'],
    ['Timeout', 'Killed', 'Killed'], ['Survived', 'Timeout', 'Timeout'],
    ['NoCoverage', 'NotRun', 'InfrastructureError'], ['Survived', 'InfrastructureError', 'InfrastructureError'],
    ['RuntimeError', 'Killed', 'InfrastructureError'],
  ]) assert.equal(combined(unit, icf), expected, `${unit} + ${icf}`);
});

const counts = { tests: 48, suites: 8, passed: 48, failed: 0, skipped: 0, cancelled: 0, todo: 0 };
const baseline = { counts, tests: Array.from({ length: 48 }, (_, i) => `test ${i}`), failures: [], seen: ['a', 'b'], hits: ['a'] };
const ids = new Set(baseline.seen);
const killed = { ...baseline, counts: { ...counts, passed: 47, failed: 1 }, failures: [{ testFailure: true }] };

test('only a complete failing run with the active marker reached can kill', () => {
  validateRun(baseline, ids);
  assert.throws(() => validateRun(killed, ids));
  assert.equal(validateRun(baseline, ids, baseline, 'a').icf, 'Survived');
  assert.equal(validateRun(killed, ids, baseline, 'a').icf, 'Killed');
  for (const change of [
    { hits: ['b'] }, { hits: ['a', 'unknown'] }, { seen: ['a'] }, { counts: undefined },
    { tests: baseline.tests.toReversed() }, { tests: baseline.tests.slice(1) },
    { counts: { ...killed.counts, cancelled: 1 } }, { counts: { ...killed.counts, skipped: 1 } },
    { failures: [] }, { failures: [{ testFailure: false, message: 'fetch failed' }] },
  ]) assert.throws(() => validateRun({ ...killed, ...change }, ids, baseline, 'a'));
});

test('refuse an empty Unit suite', () => {
  assert.throws(() => validateUnit({ testFiles: {} }, {}), /Unexpected ABAP Unit suite/);
});
