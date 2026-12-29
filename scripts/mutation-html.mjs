import assert from 'node:assert/strict';
import { reportHtml } from '@abap/stryker-plugin';

// loadReport has checked the mapping, both inventories and all statuses against
// the checkout. Give the renderer a copy so mutation.json stays Unit-only.
export async function combinedHtml({ unit, mutants, mapped, scenarios, summary }) {
  const report = structuredClone(unit);
  const rows = new Map(mutants.map(m => [m.id, m]));
  const tests = scenarios.map((name, index) => ({ id: `icf:${index}`, name }));
  const ids = new Map(tests.map(t => [t.name, t.id]));
  const unitIds = new Set(Object.values(unit.testFiles).flatMap(f => f.tests.map(t => t.id)));
  assert(tests.every(t => !unitIds.has(t.id)), 'ICF and Unit test IDs overlap');
  report.testFiles['ICF/scenarios'] = { tests };
  for (const file of Object.values(report.files)) {
    for (const m of file.mutants) {
      const row = rows.get(m.id);
      assert.equal(m.mutatorName, row.mutator);
      assert.equal(m.replacement, row.replacement);
      m.status = row.status;
      m.description += ` (Unit: ${row.unit}, ICF: ${row.icf})`;
      // Only the suite-level baseline records hits. Preserve the measured Unit
      // coveredBy list; the only per-scenario evidence is a failing test.
      if (row.icf === 'Killed') {
        m.killedBy = [...(m.killedBy ?? []), ...row.failures.map(f => ids.get(f.name))];
        if (row.unit !== 'Killed') m.statusReason = `ICF: ${row.failures[0].message}`;
      }
    }
  }
  const { Killed = 0, Survived = 0, NoCoverage = 0, CompileError = 0 } = summary.combined;
  const valid = mutants.length - CompileError;
  const heading = `<header style="font: 16px system-ui; margin: 16px 38px; color: #777">
    <h1>ABAP Unit + ICF</h1>
    <p>${Killed}/${valid} killed (${(100 * Killed / valid).toFixed(2)}%) · ${Survived} survived · ${NoCoverage} uncovered · ${CompileError} compile errors</p>
    <p>ABAP Unit: ${summary.unit.Killed ?? 0} kills · ICF: ${summary.icf.Killed ?? 0} kills (${Killed - (summary.unit.Killed ?? 0)} additional) · ICF NotRun: ${summary.icf.NotRun ?? 0}</p>
    <p>Each mutant counts once. ICF links identify failing scenarios only. Per-test coverage and execution times reflect ABAP Unit.</p>
  </header>`;
  return (await reportHtml(report, mapped)).replace('<body>', `<body>\n${heading}`);
}
