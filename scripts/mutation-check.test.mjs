// Run after npm run mutation:icf -- --full. Corrupt copies of real results so the tests
// follow the runner's inventories, including changes to tests alone.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { filterReport, summaryData } from '@abap/stryker-plugin';
import { AbapProject, findMutations, identifyMutations } from '@abap/stryker-engine';
import { compare, describeFinding, loadReport, newSurvivors, renderSummary, validateReport } from './mutation-check.mjs';
import { combined } from './mutation-results.mjs';

test('engine IDs survive line shifts and distinguish identical operators on one line', () => {
  function mutations(padding) {
    const project = AbapProject.fromFiles([{ path: 'src/zcl_example.clas.abap', content: `
      CLASS zcl_example DEFINITION PUBLIC. PUBLIC SECTION. METHODS run. ENDCLASS.
      CLASS zcl_example IMPLEMENTATION.${padding}
        METHOD run. IF 1 = 2 OR 1 = 2. RETURN. ENDIF. ENDMETHOD.
      ENDCLASS.` }]);
    return identifyMutations(findMutations(project)).filter(m => m.operator === 'EqualityNegation');
  }
  const before = mutations('');
  const after = mutations('\n\n');
  assert.equal(before.length, 2);
  assert.equal(before[0].range.start.line, before[1].range.start.line);
  assert.notEqual(before[0].id, before[1].id);
  assert.equal(after[0].range.start.line, before[0].range.start.line + 2);
  assert.deepEqual(after.map(m => m.id), before.map(m => m.id));
  const base = before.map((m, i) => ({ ...m, status: i ? 'Killed' : 'Survived' }));
  const pr = after.map(m => ({ ...m, status: 'Survived' })).reverse();
  assert.deepEqual(newSurvivors(base, pr).map(m => m.id), [before[1].id]);
});

test('a net decrease still fails for every new, previously killed or uncovered survivor', () => {
  const survived = id => ({ id, status: 'Survived' });
  const base = [1, 2, 3, 4, 5].map(survived).concat([
    { id: 6, status: 'Killed', unit: 'Survived', icf: 'Killed' }, { id: 7, status: 'NoCoverage' },
  ]);
  const pr = [1, 6, 7, 8].map(survived).concat({ id: 2, status: 'Killed' });
  assert.deepEqual(newSurvivors(base, pr).map(m => [m.id, m.previous?.status]),
    [[6, 'Killed'], [7, 'NoCoverage'], [8, undefined]]);
  assert.deepEqual(newSurvivors(base, [survived(1)]), []);
  const finding = newSurvivors(base, [{ ...survived(6), unit: 'Survived', icf: 'NoCoverage',
    file: 'foo.abap', location: { start: { line: 42 } }, mutator: 'AbapClear.ClearRemoval', replacement: '' }])[0];
  assert.match(describeFinding(finding), /foo.abap:42 6 AbapClear.ClearRemoval replacement="" Killed .*ICF: Killed/);
});

test('an ICF kill of a Unit survivor is not a new survivor', () => {
  const row = { id: 'example', unit: 'Survived', icf: 'Killed', status: combined('Survived', 'Killed') };
  assert.deepEqual(newSurvivors([], [row]), []);
});

test('validate the actual checkout and count each kill once', async () => {
  const result = await loadReport('.');
  assert.deepEqual(newSurvivors(result.mutants, result.mutants), []);
  const kills = result.mutants.filter(m => m.unit === 'Killed' || m.icf === 'Killed');
  assert.equal(result.summary.combined.Killed ?? 0, kills.length);
  assert.equal(result.summary.icf.NotRun ?? 0, result.summary.combined.CompileError ?? 0);
  const summary = renderSummary(result, result, compare(result, result));
  assert(!result.mutants.some(m => summary.includes(m.id)));
  assert.match(summary, /0\.00 pp/);
});

test('NoCoverage to Survived and Killed to NoCoverage each fail the check independently', () => {
  const row = { file: 'src/example.abap', location: { start: { line: 9 } }, mutator: 'Example.Change',
    replacement: '', unit: 'NoCoverage', icf: 'NoCoverage', status: 'NoCoverage' };
  const base = [{ ...row, id: 'a' }, { ...row, id: 'b', icf: 'Killed', status: 'Killed' }];
  const pr = [{ ...row, id: 'a', unit: 'Survived', status: 'Survived' }, { ...row, id: 'b' }];
  for (const m of pr) assert.equal(compare({ mutants: base }, { mutants: [m] }).failed, true);
  assert.equal(compare({ mutants: base }, { mutants: [] }).failed, false);
  const report = mutants => ({ tests: 1, testClasses: 1, icfTests: 1, classes: 1, mutants,
    summary: { unit: {}, icf: {}, combined: mutants === base ? { Killed: 1, NoCoverage: 1 } : { Survived: 1, NoCoverage: 1 } } });
  const result = compare(report(base), report(pr));
  assert.deepEqual(result.survivors.map(m => m.id), ['a']);
  assert.deepEqual(result.lost.map(m => m.id), ['b']);
  const text = renderSummary(report(base), report(pr), result);
  assert.match(text, /ABAP mutation check: 2 findings/);
  assert.match(text, /Combined \| 50.00 → 0.00 \(-50.00 pp\) \| 1 → 0 \(-1\) \| 0 → 1 \(\+1\)/);
  assert.match(text, /New survivors: 1\s+src\/example.abap:9 a .*NoCoverage .*-> Survived/);
  assert.match(text, /Killed → NoCoverage: 1\s+src\/example.abap:9 b .*ICF: Killed.*-> NoCoverage/);
});

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const data = {
  unit: read('reports/mutation/mutation.json'), baseline: read('reports/mutation/icf-baseline.json'),
  report: read('reports/mutation/combined.json'), mapping: read('.stryker-abap/mapping.json'), warnings: [],
};
const expected = [...data.mapping.mutants, ...data.mapping.compileErrors];

test('interactive HTML uses combined statuses, unchanged ABAP sources and only observed ICF kills', () => {
  const html = readFileSync('reports/mutation/mutation.html', 'utf8');
  assert.match(html, /<h1>ABAP Unit \+ ICF<\/h1>/);
  const report = JSON.parse(html.match(/^    app.report = (.+);$/m)[1]);
  const summary = JSON.parse(html.match(/^    const SUMMARY_DATA = (.+);$/m)[1]);
  assert.deepEqual(summary, summaryData(report));
  const rows = new Map(data.report.mutants.map(m => [m.id, m]));
  const scenarios = report.testFiles['ICF/scenarios'].tests;
  assert.deepEqual(scenarios.map(t => t.name), data.report.icfTests);
  const names = new Map(scenarios.map(t => [t.id, t.name]));
  const ids = Object.values(report.testFiles).flatMap(file => file.tests.map(t => t.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(Object.keys(report.files), Object.keys(data.unit.files));
  for (const [path, file] of Object.entries(report.files)) {
    assert.equal(file.source, data.unit.files[path].source);
    for (const [index, m] of file.mutants.entries()) {
      const original = data.unit.files[path].mutants[index];
      const row = rows.get(m.id);
      assert(rows.delete(m.id));
      assert.equal(m.id, original.id);
      assert.deepEqual(m.location, original.location);
      assert.deepEqual(m.coveredBy, original.coveredBy);
      assert.equal(m.status, row.status);
      const kills = m.killedBy ?? [];
      assert.deepEqual(kills.filter(id => !names.has(id)), original.killedBy ?? []);
      assert.deepEqual(kills.filter(id => names.has(id)).map(id => names.get(id)), (row.failures ?? []).map(f => f.name));
    }
  }
  assert.equal(rows.size, 0);
  const example = data.report.mutants.find(m => m.icf === 'Killed' && m.unit !== 'Killed');
  if (example) {
    const filtered = filterReport(report, example.mutator, ['Killed']);
    assert(filtered.files[example.file].mutants.some(m => m.id === example.id));
    assert(filtered.testFiles['ICF/scenarios'].tests.some(t => t.name === example.failures[0].name));
  }
});

test('reject omissions even when a class disappears from the mapping and both reports', () => {
  const partial = structuredClone(data);
  const name = partial.mapping.mutants[0].objectName;
  const missing = new Set(expected.filter(m => m.objectName === name).map(m => m.id));
  const keep = m => !missing.has(m.id);
  partial.mapping.mutants = partial.mapping.mutants.filter(keep);
  partial.mapping.compileErrors = partial.mapping.compileErrors.filter(keep);
  partial.report.mutants = partial.report.mutants.filter(keep);
  for (const file of Object.values(partial.unit.files)) file.mutants = file.mutants.filter(keep);
  assert.throws(() => validateReport(partial, expected), /Missing mutation/);
});

test('reject incomplete or contradictory evidence even when complete claims success', () => {
  validateReport(data, expected);
  for (const change of [
    d => { d.report.complete = false; },
    d => { delete d.mapping; },
    d => { d.warnings.push('Class left out'); },
    d => { d.mapping.ignored.push(d.mapping.mutants[0]); },
    d => { delete d.baseline; },
    d => { d.baseline.counts.failed++; d.baseline.counts.passed--; d.baseline.failures.push({}); },
    d => { d.report.icfTests.pop(); },
    d => { d.report.icfTests[0] = d.baseline.tests[0] = d.baseline.tests[1]; },
    d => { d.report.mutants[0].location.start.line++; },
    d => { d.report.mutants[0].file = 'wrong.abap'; },
    d => { d.report.mutants.pop(); },
    d => { d.report.mutants[0] = d.report.mutants[1]; },
    d => { d.report.summary.combined.Killed++; },
    d => { delete d.report.mutants[0].icf; },
    d => { d.report.mutants[0].status = 'Timeout'; },
  ]) {
    const copy = structuredClone(data);
    change(copy);
    assert.throws(() => validateReport(copy, expected), String(change));
  }
});
