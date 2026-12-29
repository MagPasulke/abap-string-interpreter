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

export function validateReport({ unit, baseline, report, mapping, warnings }, expected, full = true) {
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
  assert.equal(new Set(baseline.tests).size, baseline.tests.length, 'Ambiguous ICF scenario names');
  const covered = new Set(baseline.hits);
  const summary = { unit: {}, icf: {}, combined: {} };
  for (const m of report.mutants) {
    const original = rows.get(m.id);
    assert(original && rows.delete(m.id), `Unknown or duplicate combined mutant ${m.id}`);
    const { file, location, mutator } = original;
    assert.partialDeepStrictEqual(m, { file, location, mutator, unit: original.unit });
    assert(!m.error && (m.icf === 'Killed' || !m.failures?.length), `Unexpected failure for ${m.id}`);
    assert(['Killed', 'Survived', 'NoCoverage', 'CompileError'].includes(m.unit), `Invalid Unit status for ${m.id}`);
    if (m.unit === 'CompileError' || (!full && m.unit === 'Killed' && covered.has(m.id))) {
      assert.equal(m.icf, 'NotRun');
    } else if (!covered.has(m.id)) {
      assert.equal(m.icf, 'NoCoverage');
    } else {
      assert(['Killed', 'Survived'].includes(m.icf), `Missing ICF result for ${m.id}`);
      if (m.icf === 'Killed') {
        assert.equal(new Set(m.failures.map(f => f.name)).size, m.failures.length, `Duplicate ICF kill for ${m.id}`);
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
    unit, mapped, scenarios: baseline.tests,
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

export function lostCoverage(base, pr) {
  const killed = new Map(base.filter(m => m.status === 'Killed').map(m => [m.id, m]));
  return pr.filter(m => m.status === 'NoCoverage' && killed.has(m.id))
    .map(m => ({ ...m, previous: killed.get(m.id) }));
}

export function describeFinding(m) {
  const prior = m.previous;
  const previous = prior ? `${prior.status} (Unit: ${prior.unit}, ICF: ${prior.icf})` : 'New';
  return `${m.file.replace(/[\r\n]/g, ' ')}:${m.location.start.line} ${m.id} ${m.mutator} replacement=${JSON.stringify(m.replacement)} ` +
    `${previous} -> ${m.status} (Unit: ${m.unit}, ICF: ${m.icf})`;
}

function delta(before, after, digits = 0, suffix = '') {
  const change = after - before;
  return `${before.toFixed(digits)} → ${after.toFixed(digits)} (${change > 0 ? '+' : ''}${change.toFixed(digits)}${suffix})`;
}

export function compare(base, pr) {
  const survivors = newSurvivors(base.mutants, pr.mutants);
  const lost = lostCoverage(base.mutants, pr.mutants);
  return { survivors, lost, failed: survivors.length + lost.length > 0 };
}

export function renderSummary(base, pr, { survivors, lost }, limit = Infinity) {
  const lines = [`## ABAP mutation check: ${survivors.length + lost.length} blocking findings`, '',
    'Base → PR (Δ). Score = killed / compilable mutants. Score changes are in percentage points.', '',
    '| Suite | Score (%) | Killed | Survived | NoCoverage | CompileError | NotRun |',
    '|---|---:|---:|---:|---:|---:|---:|'];
  for (const [key, title] of [['unit', 'ABAP Unit'], ['icf', 'ICF'], ['combined', 'Combined']]) {
    const score = r => 100 * (r.summary[key].Killed ?? 0) / (r.mutants.length - (r.summary.combined.CompileError ?? 0));
    const counts = ['Killed', 'Survived', 'NoCoverage', 'CompileError', 'NotRun'].map(status =>
      delta(base.summary[key][status] ?? 0, pr.summary[key][status] ?? 0));
    lines.push(`| ${title} | ${delta(score(base), score(pr), 2, ' pp')} | ${counts.join(' | ')} |`);
  }
  const inventory = r => `${r.tests} Unit tests in ${r.testClasses} classes, ${r.icfTests} ICF tests, ${r.mutants.length} mutants in ${r.classes} classes`;
  lines.push('', `Base: ${inventory(base)}.  `, `PR: ${inventory(pr)}.`);
  for (const [title, rows] of [['New survivors', survivors], ['Killed → NoCoverage', lost]]) {
    lines.push('', `### ${title}: ${rows.length}`, '');
    for (const row of rows.slice(0, limit)) lines.push(`    ${describeFinding(row)}`);
    if (rows.length > limit) lines.push('', 'See the comparison log for all findings.');
  }
  return lines.join('\n') + '\n';
}

export async function loadReport(root, full = true) {
  // validateUnit reads test includes relative to the current checkout.
  const cwd = process.cwd();
  process.chdir(root);
  try {
    const read = path => JSON.parse(readFileSync(path, 'utf8'));
    const unit = read('reports/mutation/mutation.json');
    const result = validateReport({
      unit, baseline: read('reports/mutation/icf-baseline.json'), report: read('reports/mutation/combined.json'),
      mapping: await readMapping('.stryker-abap/mapping.json'), warnings: read('.stryker-abap/prepare-cache.json').warnings,
    }, await candidates(unit.config.abap.version), full);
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
  const result = compare(base, pr);
  console.log(renderSummary(base, pr, result));
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, renderSummary(base, pr, result, 20));
  }
  if (result.failed) process.exitCode = 1;
}
