import { execFile } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { combined, validateRun, validateUnit } from './mutation-results.mjs';
import { loadReport } from './mutation-check.mjs';
import { combinedHtml } from './mutation-html.mjs';

// Stryker just wrote a Unit-only page. Never publish that as a combined result.
const html = 'reports/mutation/mutation.html';
rmSync(html, { force: true });
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const mapping = read('.stryker-abap/mapping.json');
const unit = read('reports/mutation/mutation.json');
const mutants = validateUnit(unit, mapping);
const validIds = new Set(mapping.mutants.map(m => m.id));
const execute = promisify(execFile);
async function run(id) {
  const { stdout } = await execute(process.execPath, ['scripts/icf-mutant.mjs', ...(id ? [id] : [])],
    { timeout: 20000, killSignal: 'SIGKILL' });
  return JSON.parse(stdout);
}

const baseline = await run();
validateRun(baseline, validIds);
writeFileSync('reports/mutation/icf-baseline.json', JSON.stringify(baseline, null, 2));
const covered = new Set(baseline.hits);
for (const name of ['ZASIS_CL_HTTP_HANDLER', 'ZASIS_CL_HTTP_HANDLER_CORE', 'ZASIS_CL_HTTP_ERROR_RESPONSE']) {
  if (!mapping.mutants.some(m => m.objectName === name && covered.has(m.id))) throw Error(`ICF missed ${name}`);
}
// The PR report needs independent suite outcomes even where both suites kill.
const full = process.argv.includes('--full');
const pending = mutants.filter(m => covered.has(m.id) && (full || m.unit !== 'Killed'));
console.log(`ICF: ${baseline.tests.length} tests, ${covered.size} mutants reached, ${pending.length} to run`);
const queue = pending.values();
async function worker() {
  for (const row of queue) {
    try {
      Object.assign(row, validateRun(await run(row.id), validIds, baseline, row.id));
    } catch (error) {
      row.icf = error.killed ? 'Timeout' : 'InfrastructureError';
      row.error = error.message;
      console.error(row.id, row.icf, row.error);
    }
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
for (const row of mutants) {
  row.icf ??= row.unit === 'CompileError' || covered.has(row.id) ? 'NotRun' : 'NoCoverage';
  row.status = combined(row.unit, row.icf);
}
function totals(key) {
  const counts = {};
  for (const row of mutants) counts[row[key]] = (counts[row[key]] ?? 0) + 1;
  return counts;
}
const summary = { unit: totals('unit'), icf: totals('icf'), combined: totals('status') };
const complete = !summary.combined.InfrastructureError && !summary.icf.Timeout && !summary.unit.Timeout;
writeFileSync('reports/mutation/combined.json', JSON.stringify({ complete, summary, icfTests: baseline.tests, mutants }, null, 2));
console.log(summary);
if (!complete) process.exitCode = 1;
else writeFileSync(html, await combinedHtml(await loadReport('.', full)));
