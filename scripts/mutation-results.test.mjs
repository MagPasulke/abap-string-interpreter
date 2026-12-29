import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { combined, unitTestNames, validateRun, validateUnit } from './mutation-results.mjs';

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

const counts = { tests: 2, suites: 1, passed: 2, failed: 0, skipped: 0, cancelled: 0, todo: 0 };
const baseline = { counts, suites: ['GET'], tests: ['GET: success', 'GET: missing'], failures: [], seen: ['a', 'b'], hits: ['a'] };
const ids = new Set(baseline.seen);
const killed = { ...baseline, counts: { ...counts, passed: 1, failed: 1 }, failures: [{ testFailure: true }] };

test('ICF inventory follows the clean run and rejects even a self-consistent partial rerun', () => {
  const expanded = { ...baseline, counts: { ...counts, tests: 3, passed: 3, suites: 2 },
    suites: ['GET', 'POST'], tests: [...baseline.tests, 'POST: success'] };
  validateRun(expanded, ids);
  assert.equal(validateRun(expanded, ids, expanded, 'a').icf, 'Survived');
  assert.throws(() => validateRun(baseline, ids, expanded, 'a'), /ICF suite list changed/);
  assert.throws(() => validateRun({ ...baseline, suites: ['POST'] }, ids, baseline, 'a'), /ICF suite list changed/);
  assert.throws(() => validateRun({ ...baseline, tests: ['GET: success', 'GET: other'] }, ids, baseline, 'a'), /ICF test list changed/);
  assert.throws(() => validateRun({ ...baseline, tests: [], counts: { ...counts, tests: 0, passed: 0 } }, ids), /Empty ICF/);
  assert.throws(() => validateRun({ ...baseline, suites: [], counts: { ...counts, suites: 0 } }, ids), /Empty ICF/);
});

test('only a complete failing run with the active marker reached can kill', () => {
  validateRun(baseline, ids);
  assert.throws(() => validateRun(killed, ids));
  assert.equal(validateRun(baseline, ids, baseline, 'a').icf, 'Survived');
  assert.equal(validateRun(killed, ids, baseline, 'a').icf, 'Killed');
  for (const change of [
    { hits: ['b'] }, { hits: ['a', 'unknown'] }, { seen: ['a'] }, { counts: undefined },
    { tests: baseline.tests.toReversed() }, { tests: baseline.tests.slice(1) }, { suites: [] },
    { counts: { ...killed.counts, cancelled: 1 } }, { counts: { ...killed.counts, skipped: 1 } },
    { failures: [] }, { failures: [{ testFailure: false, message: 'fetch failed' }] },
  ]) assert.throws(() => validateRun({ ...killed, ...change }, ids, baseline, 'a'));
});

test('derive test identities from eligible ABAP includes, independent of the mutation build', t => {
  const dir = mkdtempSync(join(tmpdir(), 'unit-inventory-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const config = { input_folder: dir, input_filter: ['z(cl|bp)_'], exclude_filter: ['zbp_'] };
  const source = `CLASS ltc_base DEFINITION ABSTRACT FOR TESTING.
    PROTECTED SECTION.
      METHODS inherited FOR TESTING.
    ENDCLASS.
    CLASS ltc_child DEFINITION INHERITING FROM ltc_base FINAL FOR TESTING.
    PRIVATE SECTION.
      " METHODS commented FOR TESTING.
      METHODS: setup, first FOR TESTING,
               second FOR TESTING RAISING cx_static_check.
    ENDCLASS.`;
  for (const name of ['zcl_one', 'zbp_excluded', 'outside']) writeFileSync(join(dir, `${name}.clas.testclasses.abap`), source);
  const methods = name => ['INHERITED', 'FIRST', 'SECOND'].map(m => `${name}: LTC_CHILD->${m}`);
  assert.deepEqual(unitTestNames(config), new Set(methods('ZCL_ONE')));
  writeFileSync(join(dir, 'zcl_two.clas.testclasses.abap'), source);
  assert.deepEqual(unitTestNames(config), new Set([...methods('ZCL_ONE'), ...methods('ZCL_TWO')]));
});

test('detect missing, substituted and duplicate Unit methods by name, independent of order and case', () => {
  const first = 'ZCL_ONE: LTC_A->FIRST';
  const second = 'ZCL_ONE: LTC_A->SECOND';
  const expected = new Set([first, second]);
  const mapping = { mutants: [], compileErrors: [] };
  const validate = names => validateUnit({ files: {}, testFiles: {
    file: { tests: names.map((name, id) => ({ name, id: String(id) })) },
  } }, mapping, expected);
  validate([second.toLowerCase(), first]);
  assert.throws(() => validate([]), /Empty ABAP Unit suite/);
  assert.throws(() => validate([first]), /Missing: ZCL_ONE: LTC_A->SECOND/);
  assert.throws(() => validate([first, 'ZCL_ONE: LTC_B->SECOND']), /Missing: ZCL_ONE: LTC_A->SECOND.*Unexpected: ZCL_ONE: LTC_B->SECOND/);
  assert.throws(() => validate([first, second, first]), /Duplicate ABAP Unit test name/);
});
