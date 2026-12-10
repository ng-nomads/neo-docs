/*
 * Finds the examples files. The config key `examples` is a glob, relative to the config file
 * (default `**\/*.examples.md`). The library source folder is always searched with the default glob.
 * A README.md in the library source folder is read too when it has an example block or front-matter:
 * the README is the place for prose, but examples there still work.
 */
const fs = require('fs');
const path = require('path');
const { findSidecarFiles } = require('../../anatomy/read-sidecars.cjs');

const DEFAULT_GLOB = '**/*.examples.md';
const EXAMPLE_FENCE = /^ {0,3}(`{3,}|~{3,})\s*(html|ts|typescript|json)\b[^\n]*\bexample\b/m;

const hasExamples = (filePath) => {
  const text = fs.readFileSync(filePath, 'utf8');
  return text.startsWith('---\n') || EXAMPLE_FENCE.test(text);
};

/** Returns absolute paths: README files first, then `*.examples.md`, each sorted (later files win on front-matter). */
function findExampleFiles({ configDir, config, libraryDir }) {
  const pattern = config.examples || DEFAULT_GLOB;
  const found = new Set([
    ...findSidecarFiles(libraryDir, DEFAULT_GLOB),
    ...(configDir ? findSidecarFiles(configDir, pattern) : []),
  ]);
  const readmes = findSidecarFiles(libraryDir, '**/README.md').filter(hasExamples);
  return [...readmes.sort(), ...[...found].sort()].map((filePath) => path.resolve(filePath));
}

module.exports = { findExampleFiles, DEFAULT_GLOB };
