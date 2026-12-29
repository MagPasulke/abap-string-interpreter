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

function score(killed, total) {
  return total ? `${(100 * killed / total).toFixed(1)}%` : '—';
}

function counts(label, result) {
  const { tests, testClasses, icfTests, classes, mutants, summary } = result;
  const both = mutants.filter(m => m.unit === 'Killed' && m.icf === 'Killed').length;
  const valid = mutants.length - (summary.combined.CompileError ?? 0);
  return `### ${label}: ${mutants.length} mutants in ${classes} classes\n\n` +
    `${tests} ABAP Unit tests in ${testClasses} global classes; ${icfTests} ICF tests.\n\n` +
    '| Suite | Score | Killed | Survived | NoCoverage | CompileError | NotRun |\n|---|---:|---:|---:|---:|---:|---:|\n' +
    [['ABAP Unit', summary.unit], ['ICF', summary.icf], ['Combined', summary.combined]].map(([suite, s]) =>
      `| ${suite} | ${score(s.Killed ?? 0, valid)} | ${s.Killed ?? 0} | ${s.Survived ?? 0} | ${s.NoCoverage ?? 0} | ${s.CompileError ?? 0} | ${s.NotRun ?? 0} |`).join('\n') +
    `\n\nKilled by Unit alone: ${(summary.unit.Killed ?? 0) - both} · ICF alone: ${(summary.icf.Killed ?? 0) - both} · Both: ${both}`;
}

// Paths and replacements are PR input. Keep them inside their Markdown cells.
function code(text) {
  return `<code>${text.replace(/[&<>|`*_~[\]\\\r\n]/g, c => `&#${c.charCodeAt(0)};`)}</code>`;
}

function details(label, { mutants }) {
  const files = Map.groupBy(mutants, m => m.file);
  const lines = [`### ${label} results by file`, '',
    '| ABAP file | Unit score | ICF score | Combined score | Killed | Survived | NoCoverage | CompileError |',
    '|---|---:|---:|---:|---:|---:|---:|---:|'];
  for (const [file, rows] of files) {
    const valid = rows.filter(m => m.status !== 'CompileError').length;
    const scores = ['unit', 'icf', 'status'].map(key => score(rows.filter(m => m[key] === 'Killed').length, valid));
    const counts = ['Killed', 'Survived', 'NoCoverage', 'CompileError'].map(s => rows.filter(m => m.status === s).length);
    lines.push(`| ${code(file)} | ${scores.join(' | ')} | ${counts.join(' | ')} |`);
  }
  lines.push('', `### ${label} mutation details`, '');
  for (const [file, rows] of files) {
    const survivors = rows.filter(m => m.status === 'Survived').length;
    lines.push(`<details><summary>${code(file)} — ${rows.length} mutants, ${survivors} survived</summary>`, '',
      '| Line | ID | Unit | ICF | Combined | Operator | Replacement |', '|---:|---|---|---|---|---|---|');
    for (const m of rows) {
      lines.push(`| ${m.location.start.line} | ${code(m.id)} | ${m.unit} | ${m.icf} | **${m.status}** | ${code(m.mutator)} | ${code(JSON.stringify(m.replacement))} |`);
    }
    lines.push('', '</details>', '');
  }
  return lines.join('\n');
}

export function describeFinding(m) {
  const prior = m.previous;
  const previous = prior ? `${prior.status} (Unit: ${prior.unit}, ICF: ${prior.icf})` : 'New';
  return `${m.file.replace(/[\r\n]/g, ' ')}:${m.location.start.line} ${m.id} ${m.mutator} replacement=${JSON.stringify(m.replacement)} ` +
    `${previous} -> Survived (Unit: ${m.unit}, ICF: ${m.icf})`;
}

export function renderSummary(base, pr, findings) {
  return [`## New surviving ABAP mutants: ${findings.length}`, ...findings.map(m => `    ${describeFinding(m)}`),
    counts('PR', pr), counts('Base', base),
    'Score = killed / compilable mutants, including uncovered code. Per-file counts are combined. Expand a file for every mutation. `""` means deletion.',
    details('PR', pr), `<details><summary>Base: all ${base.mutants.length} mutants by file</summary>\n\n${details('Base', base)}\n</details>`,
  ].join('\n\n') + '\n';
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
  const findings = newSurvivors(base.mutants, pr.mutants);
  const summary = renderSummary(base, pr, findings);
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) {
    // GitHub rejects the whole step summary above 1 MiB. Keep the full log.
    const display = Buffer.byteLength(summary) < 1_040_000 ? summary :
      `## New surviving ABAP mutants: ${findings.length}\n\n${counts('PR', pr)}\n\n${counts('Base', base)}\n\nFull results exceed the summary limit. Open the comparison step log for every mutation.\n`;
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, display);
  }
  if (findings.length) process.exitCode = 1;
}
