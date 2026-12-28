// One process per run: the transpiled runtime caches classes and owns the SQLite connection.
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
    // Only switch the original-branch guards emitted by stryker-abap 0.1.1.
    const source = result.source.toString().replace(/true\s*\/\*stryker-abap:([a-f0-9]+)\*\//g, (_, id) => {
      seen.add(id);
      return `globalThis.originalBranch('${id}')`;
    });
    return { ...result, source };
  },
});

const tests = [];
const failures = [];
let counts;
for await (const { type, data } of run({ files: ['__test/integration/icf.test.mjs'], isolation: 'none' })) {
  if (type === 'test:summary') counts = data.counts;
  if (type !== 'test:pass' && type !== 'test:fail') continue;
  const error = data.details.error;
  if (data.details.type === 'suite' && (!error || error.failureType === 'subtestsFailed')) continue;
  tests.push(data.name);
  if (error) {
    const cause = error.cause;
    const responseError = cause?.code === 'ERR_ASSERTION' ||
      (cause instanceof SyntaxError && cause.stack.includes('JSON.parse')) ||
      (cause instanceof TypeError && cause.stack.includes('/integration/scenarios.mjs:') && !cause.cause);
    failures.push({ name: data.name, message: error.message, testFailure: error.failureType === 'testCodeFailure' && responseError });
  }
}
console.log(JSON.stringify({ counts, tests, failures, seen: [...seen], hits: [...hits] }));
