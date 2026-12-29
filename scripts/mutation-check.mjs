import assert from 'node:assert/strict';
import { appendFileSync, readFileSync } from 'node:fs';
import { AbapProject, findMutations, identifyMutations, loadAbapGitFiles, readMapping, toMappedMutant } from '@abap/stryker-engine';
import { combined, validateRun, validateUnit } from './mutation-results.mjs';
import config from '../abap_transpile.json' with { type: 'json' };

// Enumerate candidates before transpilation. A skipped class can disappear from
// the mapping AND both reports; comparing those files alone would miss it.
async function candidates(version) {
  const include = config.input_filter.map(pattern => new RegExp(pattern, 'i'));
  const exclude = config.exclude_filter.map(pattern => new RegExp(pattern, 'i'));
  const files = (await loadAbapGitFiles('src'))
    .map(f => ({ ...f, path: `src/${f.path}` }))
    .filter(f => !include.length || include.some(re => re.test(f.path)))
    .filter(f => !exclude.some(re => re.test(f.path)));
  const project = AbapProject.fromFiles(files, { version });
  assert.deepEqual(project.unparsedStatements(), [], 'Unparsed ABAP in mutation scope');
  return identifyMutations(findMutations(project));
}

export function validateReport({ unit, baseline, report, mapping, warnings }, expected) {
  assert.equal(report.complete, true, 'Incomplete combined report');
  assert.deepEqual(warnings, [], `Mutation preparation warnings: ${warnings}`);
  assert.deepEqual(mapping.ignored, [], 'Ignored mutations are not allowed');
  const mapped = new Map([...mapping.mutants, ...mapping.compileErrors].map(m => [m.id, m]));
  assert(expected.length && mapping.mutants.length, 'Empty mutation run');
  for (const mutation of expected) {
    const entry = mapped.get(mutation.id);
    assert(entry, `Missing mutation ${mutation.id} in ${mutation.file}`);
    assert.deepEqual(toMappedMutant(entry), toMappedMutant(mutation));
  }
  assert.equal(mapped.size, expected.length, 'Unexpected mutations');

  // Reuse the combined runner's checkout-specific inventories and baseline checks.
  const rows = new Map(validateUnit(unit, mapping).map(m => [m.id, m]));
  validateRun(baseline, new Set(mapping.mutants.map(m => m.id)));
  assert.deepEqual(report.icfTests, baseline.tests, 'ICF inventory mismatch');
  const covered = new Set(baseline.hits);
  const summary = { unit: {}, icf: {}, combined: {} };
  for (const m of report.mutants) {
    const original = rows.get(m.id);
    assert(original && rows.delete(m.id), `Unknown or duplicate combined mutant ${m.id}`);
    const { file, location, mutator } = original;
    assert.partialDeepStrictEqual(m, { file, location, mutator, unit: original.unit });
    assert(!m.error && (m.icf === 'Killed' || !m.failures?.length), `Unexpected failure for ${m.id}`);
    assert(['Killed', 'Survived', 'NoCoverage', 'CompileError'].includes(m.unit), `Invalid Unit status for ${m.id}`);
    if (m.unit === 'CompileError' || (covered.has(m.id) && m.unit === 'Killed')) {
      assert.equal(m.icf, 'NotRun');
    } else if (!covered.has(m.id)) {
      assert.equal(m.icf, 'NoCoverage');
    } else {
      assert(['Killed', 'Survived'].includes(m.icf), `Missing ICF result for ${m.id}`);
      if (m.icf === 'Killed') {
        assert(m.failures?.length && m.failures.every(f => f.testFailure && baseline.tests.includes(f.name)),
          `Missing ICF kill evidence for ${m.id}`);
      }
    }
    assert.equal(m.status, combined(m.unit, m.icf), `Invalid combined status for ${m.id}`);
    for (const [key, status] of [['unit', m.unit], ['icf', m.icf], ['combined', m.status]]) {
      summary[key][status] = (summary[key][status] ?? 0) + 1;
    }
  }
  assert.equal(rows.size, 0, 'Missing combined results');
  assert.deepEqual(report.summary, summary, 'Inconsistent mutation totals');
  const tests = Object.values(unit.testFiles).flatMap(f => f.tests);
  return {
    tests: tests.length, testClasses: new Set(tests.map(t => t.name.split(':')[0])).size,
    icfTests: baseline.tests.length, classes: new Set(expected.map(m => m.objectName)).size,
    summary, mutants: report.mutants.map(m => ({ ...m, replacement: mapped.get(m.id).replacement })),
  };
}

// The pinned engine includes the code unit, statement, operator, original,
// replacement and occurrence index in the ID, independent of line and column.
export function newSurvivors(base, pr) {
  const previous = new Map(base.map(m => [m.id, m]));
  return pr.filter(m => m.status === 'Survived' && previous.get(m.id)?.status !== 'Survived')
    .map(m => ({ ...m, previous: previous.get(m.id) }));
}

function counts(label, result) {
  const { tests, testClasses, icfTests, classes, mutants, summary } = result;
  return `### ${label}: ${mutants.length} mutants in ${classes} classes\n\n` +
    `${tests} ABAP Unit tests in ${testClasses} global classes; ${icfTests} ICF tests.\n\n` +
    '| Suite | Killed | Survived | NoCoverage | CompileError | NotRun |\n|---|---:|---:|---:|---:|---:|\n' +
    Object.entries(summary).map(([suite, s]) =>
      `| ${suite} | ${s.Killed ?? 0} | ${s.Survived ?? 0} | ${s.NoCoverage ?? 0} | ${s.CompileError ?? 0} | ${s.NotRun ?? 0} |`).join('\n');
}

export function describeFinding(m) {
  const prior = m.previous;
  const previous = prior ? `${prior.status} (Unit: ${prior.unit}, ICF: ${prior.icf})` : 'New';
  return `${m.file}:${m.location.start.line} ${m.id} ${m.mutator} replacement=${JSON.stringify(m.replacement)} ` +
    `${previous} -> Survived (Unit: ${m.unit}, ICF: ${m.icf})`;
}

export async function loadReport(root) {
  // validateUnit reads test includes relative to the current checkout.
  const cwd = process.cwd();
  process.chdir(root);
  try {
    const read = path => JSON.parse(readFileSync(path, 'utf8'));
    const unit = read('reports/mutation/mutation.json');
    const result = validateReport({
      unit, baseline: read('reports/mutation/icf-baseline.json'), report: read('reports/mutation/combined.json'),
      mapping: await readMapping('.stryker-abap/mapping.json'), warnings: read('.stryker-abap/prepare-cache.json').warnings,
    }, await candidates(unit.config.abap.version));
    return { ...result, config: unit.config.abap, stryker: unit.framework.version };
  } finally {
    process.chdir(cwd);
  }
}

if (import.meta.main) {
  assert.equal(process.argv.length, 4, 'Usage: node scripts/mutation-check.mjs BASE_DIR PR_DIR');
  const base = await loadReport(process.argv[2]);
  const pr = await loadReport(process.argv[3]);
  assert.deepEqual(pr.config, base.config, 'Different ABAP mutation settings or dependencies');
  assert.equal(pr.stryker, base.stryker, 'Different Stryker versions');
  const findings = newSurvivors(base.mutants, pr.mutants);
  const summary = [`## New surviving ABAP mutants: ${findings.length}`, counts('Base', base), counts('PR', pr),
    ...findings.map(m => `    ${describeFinding(m)}`)].join('\n\n') + '\n';
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  if (findings.length) process.exitCode = 1;
}
