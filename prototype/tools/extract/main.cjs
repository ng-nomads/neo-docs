#!/usr/bin/env node
/**
 * Throwaway neo-docs extractor. Reads an Angular library with the TypeScript type checker
 * (read-only) and writes data/library.json and data/library.js for the prototype, and the library
 * inventory (every declaration and the relation graph) as data/inventory.json and data/inventory.js,
 * and the library guides (README, CONTRIBUTING, docs/) as data/guides.json, data/guides.js and data/guides/.
 *
 * Usage: node tools/extract/main.cjs [repoRoot] [libraryDir] [outputDir] [configFile] [--library <slug>]...
 * The config (default trial/neo-docs.config.json) gives the docs files (`docs.sidecars`), the
 * examples files (`examples`, default `**\/*.examples.md`) and the sample defaults (`samples`).
 * See docs/ANATOMY-TAGS.md and docs/PLAN.md "Examples and variants".
 * The work is in session/extract-to-folder.cjs; `neo-docs dev` runs it in a kept worker
 * (session/extract-worker.cjs). NEO_DOCS_PROFILE=1 prints the phase table (docs/PERFORMANCE.md).
 */
const path = require('path');
const { extractToFolder } = require('./session/extract-to-folder.cjs');
const { extractTimer } = require('../profile/phase-timer.cjs');
const { libraryArguments } = require('../config/library-filter.cjs');

const libraries = libraryArguments(process.argv);
const positional = process.argv.slice(2).filter((value, index, list) => !value.startsWith('--library') && list[index - 1] !== '--library');
const { lines } = extractToFolder({
  repoRoot: positional[0] || undefined,
  libraryDir: positional[1] || undefined,
  outputDir: positional[2] || path.join(__dirname, '../../data'),
  configFile: positional[3] || undefined,
  libraries: libraries.length ? libraries : undefined,
});
lines.forEach((line) => console.log(line));
extractTimer.print();
