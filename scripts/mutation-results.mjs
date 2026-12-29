import assert from 'node:assert/strict';

// Pin the suite sizes so a silently omitted class or scenario cannot lower the baseline.
const unitClasses = {
  ZASIS_CL_AUTH_CHECKER: 2, ZASIS_CL_CALC_EXPORT_URL: 6, ZASIS_CL_CATSTATTEXT: 3,
  ZASIS_CL_CLASS_VALIDATOR: 3, ZASIS_CL_CONFIG: 9, ZASIS_CL_CONFIGKEYTEXT: 3,
  ZASIS_CL_CUSTOMLOGIC_RESOLVER: 1, ZASIS_CL_EV_PRODUCER_RESOLVER: 1,
  ZASIS_CL_EXPORT_MAPPER: 8, ZASIS_CL_EXTENSION_FACTORY: 3,
  ZASIS_CL_GET_DOMAIN_FIX_VALUES: 11,
  ZASIS_CL_HTTP_HANDLER_CLD: 7, ZASIS_CL_HTTP_HANDLER_CORE: 2, ZASIS_CL_HTTP_REQU_VALIDATOR: 28,
  ZASIS_CL_INTERPRETER: 45, ZASIS_CL_INTERPRETTYPETEXT: 2, ZASIS_CL_RULESET_FACTORY: 10,
  ZASIS_CX_EXC: 19, ZASIS_CX_NO_AUTH: 3, ZASIS_CX_RULESET_UI: 10,
};

export function validateUnit(report, mapping) {
  const tests = Object.values(report.testFiles).flatMap(f => f.tests);
  const classes = {};
  for (const test of tests) {
    const name = test.name.split(':')[0];
    classes[name] = (classes[name] ?? 0) + 1;
  }
  assert.deepEqual(classes, unitClasses, 'Unexpected ABAP Unit suite');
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
  const { counts, failures, tests, hits, seen } = run;
  assert.equal(counts.tests, 48);
  assert.equal(counts.suites, 8);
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
