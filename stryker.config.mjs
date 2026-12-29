import { defineAbapConfig } from '@abap/stryker-config';
import { mutationLibs } from './scripts/mutation-libs.ts';

// Mutation testing of the ABAP Unit tests (npm run mutation), see docs/technical/testing.md
export default defineAbapConfig({
  // Must not exist: Stryker crashes on a tsconfig.json with TypeScript 7, and the ABAP run does not need one
  tsconfigFile: 'tsconfig.not-used-by-stryker.json',
  // Anchored with "/": a plain "output" would also exclude .stryker-abap/output, which Stryker needs
  ignorePatterns: ['/.stryker-abap/deps', '/output', '/coverage', '/docs', '/assets'],
  timeoutMS: 10000,
  // The default (CPU cores - 1) is not faster here, it only starts more processes
  concurrency: 4,
  abap: {
    sourceDirs: ['src'],
    // dependencyDirs and openAbap: the libraries of abap_transpile.json at the same commits
    ...mutationLibs(),
    version: 'v758',
    transpileConfig: 'abap_transpile.json',
  },
});
