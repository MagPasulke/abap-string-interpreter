import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { MemoryFile, Registry } from '@abaplint/core';
import config from '../abap_transpile.json' with { type: 'json' };

// Read the checkout independently: a class omitted during mutation transpilation
// would also be absent from any inventory derived from the generated files.
export function unitTestNames({ input_folder, input_filter, exclude_filter } = config) {
  const include = input_filter.map(pattern => new RegExp(pattern, 'i'));
  const exclude = exclude_filter.map(pattern => new RegExp(pattern, 'i'));
  const files = globSync([input_folder].flat().map(dir => `${dir}/**/*.clas.testclasses.abap`))
    .filter(file => !include.length || include.some(re => re.test(file)))
    .filter(file => !exclude.some(re => re.test(file)))
    .map(file => new MemoryFile(file, readFileSync(file, 'utf8')));
  const registry = new Registry().addFiles(files).parse();
  const names = new Set();
  for (const object of registry.getObjects()) {
    const classes = object.getABAPFiles().flatMap(file => file.getInfo().listClassDefinitions());
    const byName = new Map(classes.map(c => [c.name.toUpperCase(), c]));
    for (const cls of classes) {
      if (!cls.isForTesting || cls.isAbstract) continue;
      const ancestors = new Set();
      for (let def = cls; def; def = byName.get(def.superClassName?.toUpperCase())) {
        assert(!ancestors.has(def), `Circular inheritance in ${object.getName()}: ${cls.name}`);
        ancestors.add(def);
        for (const method of def.methods) {
          if (method.isForTesting) names.add(`${object.getName()}: ${cls.name}->${method.name}`.toUpperCase());
        }
      }
    }
  }
  return names;
}

export function validateUnit(report, mapping, expectedTests = unitTestNames()) {
  const tests = Object.values(report.testFiles).flatMap(f => f.tests);
  assert(expectedTests.size && tests.length, 'Empty ABAP Unit suite');
  const actual = new Set(tests.map(test => test.name.toUpperCase()));
  const missing = [...expectedTests.difference(actual)];
  const unexpected = [...actual.difference(expectedTests)];
  assert(!missing.length && !unexpected.length,
    `ABAP Unit inventory mismatch. Missing: ${missing.join(', ') || 'none'}. Unexpected: ${unexpected.join(', ') || 'none'}`);
  assert.equal(actual.size, tests.length, 'Duplicate ABAP Unit test name');
  const ids = new Set(tests.map(t => t.id));
  assert.equal(ids.size, tests.length);
  const expected = new Map([...mapping.mutants, ...mapping.compileErrors].map(m => [m.id, m]));
  assert.equal(expected.size, mapping.mutants.length + mapping.compileErrors.length);
  const compileErrors = new Set(mapping.compileErrors.map(m => m.id));
  const rows = [];
  for (const [file, { mutants }] of Object.entries(report.files)) {
    for (const { id, location, status, killedBy, coveredBy, testsCompleted, statusReason } of mutants) {
      const entry = expected.get(id);
      assert.ok(entry && expected.delete(id), `Unknown or duplicate mutant ${id}`);
      assert.equal(entry.file, file);
      assert.deepEqual(entry.range, location);
      assert.equal(status === 'CompileError', compileErrors.has(id));
      if (status === 'Killed') assert.ok(testsCompleted && killedBy?.length && killedBy.every(k => ids.has(k)));
      if (status === 'Survived') assert.ok(testsCompleted && testsCompleted === coveredBy.length);
      if (status === 'NoCoverage') assert.equal(coveredBy.length, 0);
      rows.push({ id, file, location, mutator: `${entry.mutatorName}.${entry.operator}`, unit: status, statusReason });
    }
  }
  assert.equal(expected.size, 0, 'Missing Unit results');
  return rows;
}

export function validateRun(run, validIds, baseline, active) {
  const { counts, failures, tests, suites, hits, seen } = run;
  assert(counts.tests > 0 && counts.suites > 0, 'Empty ICF suite');
  assert.equal(suites.length, counts.suites);
  assert.equal(counts.passed + counts.failed, counts.tests);
  assert.equal(counts.cancelled + counts.skipped + counts.todo, 0);
  assert.equal(tests.length, counts.tests);
  assert.equal(failures.length, counts.failed);
  assert.deepEqual(new Set(seen), validIds, 'Incomplete mutation instrumentation');
  assert.ok(hits.length && hits.every(id => validIds.has(id)), 'Unknown or missing coverage');
  if (!active) {
    assert.equal(counts.failed, 0, 'ICF baseline failed');
    return;
  }
  assert.deepEqual(suites, baseline.suites, 'ICF suite list changed');
  assert.deepEqual(tests, baseline.tests, 'ICF test list changed');
  assert.ok(hits.includes(active), `Mutant ${active} was not reached`);
  assert.ok(failures.every(f => f.testFailure), `Unexpected failure: ${JSON.stringify(failures.find(f => !f.testFailure))}`);
  return failures.length ? { icf: 'Killed', failures } : { icf: 'Survived' };
}

export function combined(unit, icf) {
  if (unit === 'CompileError') return unit;
  if (icf === 'InfrastructureError' || !['Killed', 'Survived', 'NoCoverage', 'Timeout'].includes(unit)) return 'InfrastructureError';
  if (unit === 'Killed' || icf === 'Killed') return 'Killed';
  if (unit === 'Timeout' || icf === 'Timeout') return 'Timeout';
  if (!['Survived', 'NoCoverage'].includes(icf)) return 'InfrastructureError';
  return unit === 'Survived' || icf === 'Survived' ? 'Survived' : 'NoCoverage';
}
