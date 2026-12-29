// One process per run: the transpiled runtime caches classes and owns the SQLite connection.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { run } from 'node:test';

const active = process.argv[2];
const seen = new Set();
const hits = new Set();
globalThis.originalBranch = id => {
  hits.add(id);
  return id !== active;
};

const output = new URL('../.stryker-abap/output/', import.meta.url).href;
registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.endsWith('/helpers/icf-server.mjs')) {
      specifier = specifier.replace('../../../output/express-icf-shim/', `${output}project/`)
        .replace('../../../output/', output);
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    const result = next(url, context);
    if (!url.startsWith(`${output}project/zasis_`) || !url.endsWith('.mjs')) return result;
    // Only switch the original-branch guards emitted by stryker-abap.
    const source = result.source.toString().replace(/true\s*\/\*stryker-abap:([a-f0-9]+)\*\//g, (_, id) => {
      seen.add(id);
      return `globalThis.originalBranch('${id}')`;
    });
    return { ...result, source };
  },
});

const tests = [];
const suites = [];
const pending = new Map();
const failures = [];
let counts;
for await (const { type, data } of run({ files: ['__test/integration/icf.test.mjs'], isolation: 'none' })) {
  if (type === 'test:summary') counts = data.counts;
  if (type === 'test:enqueue') pending.set(data.testId, data.name);
  if (type !== 'test:pass' && type !== 'test:fail') continue;
  assert(pending.delete(data.testId), `Unexpected ICF result: ${data.name}`);
  const error = data.details.error;
  // Different endpoints can use the same scenario name.
  const name = data.classname ? `${data.classname}: ${data.name}` : data.name;
  if (data.details.type === 'suite') {
    if (error && error.failureType !== 'subtestsFailed') throw error;
    suites.push(name);
    continue;
  }
  tests.push(name);
  if (error) {
    const cause = error.cause;
    const responseError = cause?.code === 'ERR_ASSERTION' ||
      (cause instanceof SyntaxError && cause.stack.includes('JSON.parse')) ||
      (cause instanceof TypeError && cause.stack.includes('/integration/scenarios.mjs:') && !cause.cause);
    failures.push({ name, message: error.message, testFailure: error.failureType === 'testCodeFailure' && responseError });
  }
}
assert.equal(pending.size, 0, `Missing ICF results: ${[...pending.values()].join(', ')}`);
console.log(JSON.stringify({ counts, tests, suites, failures, seen: [...seen], hits: [...hits] }));
