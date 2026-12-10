/**
 * Makes the TypeScript program of the extract, and keeps it for the next run of the extract worker
 * (`neo-docs dev`). Three cases:
 * - same: the same root files, the same options and no file of the program changed on disk (an
 *   .md, .html, guide or docs file edit). The kept program and its type checker are used again;
 * - changed: a new program with the kept one as `oldProgram`. Unchanged files are not parsed or
 *   bound again (source-cache.cjs). The type checker is new;
 * - first: a new program.
 * The one-shot extract (main.cjs, `neo-docs build`, `neo-docs check`) does not use this loader.
 */
const { sharedSourceCache } = require('./source-cache.cjs');

function createProgramLoader() {
  let sources = null;
  let kept = null;
  let lastCase = 'none';

  /** @returns the program for these root files and options */
  function load(typescript, rootNames, options) {
    if (!sources || sources.typescript !== typescript) {
      sources = { typescript, cache: sharedSourceCache(typescript) };
      kept = null;
    }
    const rootKey = rootNames.join('\n');
    const optionsKey = JSON.stringify(options);
    const isSameSetup = kept && kept.optionsKey === optionsKey;
    if (isSameSetup && kept.rootKey === rootKey && sources.cache.isSame(kept.program)) {
      lastCase = 'same';
      return kept.program;
    }
    const oldProgram = isSameSetup ? kept.program : undefined;
    const program = typescript.createProgram({ rootNames, options, host: sources.cache.createHost(options), oldProgram });
    lastCase = oldProgram ? 'changed' : 'first';
    kept = { program, rootKey, optionsKey };
    return program;
  }

  /** 'first', 'changed' or 'same': what the last load did (for the profile table). */
  const lastLoad = () => lastCase;

  return { load, lastLoad };
}

module.exports = { createProgramLoader };
