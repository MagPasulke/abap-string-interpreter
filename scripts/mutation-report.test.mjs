// Run after npm run mutation:icf. Exercise the real mapping and reports from this checkout.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { validateUnit } from './mutation-results.mjs';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const mapping = read('.stryker-abap/mapping.json');
const report = read('reports/mutation/combined.json');

test('report every mapped ID once and detect removal of the classic HTTP handler through ICF', () => {
  assert.ok(report.complete);
  const expected = [...mapping.mutants, ...mapping.compileErrors];
  assert.deepEqual(report.mutants.map(m => m.id).sort(), expected.map(m => m.id).sort());
  const handler = mapping.mutants.find(m => m.codeUnit === 'ZASIS_CL_HTTP_HANDLER=>IF_HTTP_EXTENSION~HANDLE_REQUEST'
    && m.operator === 'MethodBodyRemoval');
  const row = report.mutants.find(m => m.id === handler.id);
  assert.equal(row.file, handler.file);
  assert.deepEqual(row.location, handler.range);
  assert.equal(row.unit, 'NoCoverage');
  assert.equal(row.icf, 'Killed');
  assert.equal(row.status, 'Killed');
  assert.ok(row.failures.length);
});

test('reject missing, duplicated and mislocated Unit results', () => {
  const unit = read('reports/mutation/mutation.json');
  validateUnit(unit, mapping);
  const mutants = Object.values(unit.files).find(f => f.mutants.length).mutants;
  const row = mutants.pop();
  assert.throws(() => validateUnit(unit, mapping), /Missing Unit results/);
  mutants.push(row, row);
  assert.throws(() => validateUnit(unit, mapping), /duplicate mutant/);
  mutants.pop();
  row.location.start.line++;
  assert.throws(() => validateUnit(unit, mapping));
});
