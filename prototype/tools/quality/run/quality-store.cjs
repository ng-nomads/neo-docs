/**
 * The quality cache: .cache/quality/<library key>/ in the neo-docs folder (git-ignored).
 * The key is a hash of the library root, so a scratch copy and the real library do not mix.
 * - lint.json:     { files: { [file]: { hash, errors, warnings, problems } } }
 * - tests.json:    { runnerKey, specs: { [spec]: { inputHash, tests } } }
 * - coverage.json: { files: { [file]: counts } }
 * - eslint-cache:  the ESLint cache file; coverage-work/: the runner's coverage folder.
 * Files are written with sorted keys and no time stamps: the same results give the same bytes.
 */
const fs = require('fs');
const path = require('path');
const { CACHE } = require('../../../../preview/tools/read-config.cjs');
const { hashText } = require('./library-paths.cjs');
const { sortKeys } = require('../coverage/coverage-merge.cjs');

const STORE_FILES = ['lint', 'tests', 'coverage'];

/** The cache folder of a library. */
const storeFolderOf = (libraryRoot) => path.join(CACHE, 'quality', hashText(path.resolve(libraryRoot)));

/** Sorts the keys of the maps in a store object (files, specs). */
function sortStore(content) {
  return Object.fromEntries(Object.entries(content).map(([key, value]) => [key, ['files', 'specs'].includes(key) ? sortKeys(value) : value]));
}

function openStore(libraryRoot) {
  const folder = storeFolderOf(libraryRoot);
  const fileOf = (name) => path.join(folder, `${name}.json`);
  return {
    folder,
    eslintCache: path.join(folder, 'eslint-cache'),
    coverageWork: path.join(folder, 'coverage-work'),
    reportFile: path.join(folder, 'last-test-report.json'),
    /** The content of a store file, or null when there is none (or it does not parse). */
    read(name) {
      try {
        return JSON.parse(fs.readFileSync(fileOf(name), 'utf8'));
      } catch {
        return null;
      }
    },
    write(name, content) {
      fs.mkdirSync(folder, { recursive: true });
      const temporary = `${fileOf(name)}.${process.pid}.part`;
      fs.writeFileSync(temporary, `${JSON.stringify(sortStore(content), null, 1)}\n`);
      fs.renameSync(temporary, fileOf(name));
    },
    /** Every store file, as { lint, tests, coverage } (null for a missing one). */
    readAll() {
      return Object.fromEntries(STORE_FILES.map((name) => [name, this.read(name)]));
    },
  };
}

module.exports = { openStore, storeFolderOf };
