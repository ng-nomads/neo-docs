/**
 * Delta selection: which spec files a change needs.
 * - A changed spec file runs itself. A removed spec file drops its saved results.
 * - A changed source file (.ts, .html, .scss, .css) runs the specs in its own folder: the folder
 *   is the component (component-map.cjs uses the same rule for the summary).
 * - A change to a file that every spec reads (test set-up, providers, runner config, tsconfig)
 *   needs a full run.
 * - Other files (md, json, images) run nothing.
 * After a restart, `selectStaleSpecs` finds the specs whose folder changed while dev was off.
 */
const fs = require('fs');
const path = require('path');
const { hashText, toPosix } = require('../run/library-paths.cjs');

const SOURCE_FILE = /\.(ts|html|scss|css)$/;
const SPEC_FILE = /\.spec\.ts$/;

const specsInFolder = (folder, list) => list(folder).filter((name) => SPEC_FILE.test(name)).map((name) => path.join(folder, name));

const listNames = (folder) => {
  try {
    return fs.readdirSync(folder);
  } catch {
    return [];
  }
};

/**
 * @param changedFiles absolute paths
 * @param options.libraryRoot absolute
 * @param options.fullRunFiles absolute paths that need a full run
 * @param options.list (folder) => names (fs by default)
 * @param options.exists (file) => boolean (fs by default)
 * @returns {{ isFull: boolean, specs: string[], removedSpecs: string[] }} library-relative paths
 */
function selectSpecs(changedFiles, { libraryRoot, fullRunFiles = [], list = listNames, exists = fs.existsSync }) {
  const fullRun = new Set(fullRunFiles);
  const specs = new Set();
  const removedSpecs = new Set();
  const relative = (file) => toPosix(path.relative(libraryRoot, file));
  for (const file of changedFiles) {
    if (fullRun.has(file)) return { isFull: true, specs: [], removedSpecs: [] };
    if (!SOURCE_FILE.test(file)) continue;
    if (SPEC_FILE.test(file)) {
      (exists(file) ? specs : removedSpecs).add(relative(file));
      continue;
    }
    specsInFolder(path.dirname(file), list).forEach((spec) => specs.add(relative(spec)));
  }
  return { isFull: false, specs: [...specs].sort(), removedSpecs: [...removedSpecs].sort() };
}

/** The hash of the source files in the folder of a spec: it changes when the component changes. */
function hashSpecInputs(specFile, { list = listNames, read = fs.readFileSync } = {}) {
  const folder = path.dirname(specFile);
  const parts = list(folder).filter((name) => SOURCE_FILE.test(name)).sort().map((name) => `${name}\n${read(path.join(folder, name))}`);
  return hashText(parts.join('\n'));
}

/**
 * The specs to run after a restart: new specs and specs whose inputs changed.
 * @param specFiles absolute paths of every spec of the library
 * @param saved { [relativeSpec]: { inputHash } }
 * @param hashOf (absoluteSpec) => hash
 * @returns {{ specs: string[], removedSpecs: string[] }} library-relative paths
 */
function selectStaleSpecs(specFiles, saved, { libraryRoot, hashOf = hashSpecInputs }) {
  const relative = (file) => toPosix(path.relative(libraryRoot, file));
  const current = new Set(specFiles.map(relative));
  const specs = specFiles.filter((file) => saved[relative(file)]?.inputHash !== hashOf(file)).map(relative);
  const removedSpecs = Object.keys(saved).filter((spec) => !current.has(spec));
  return { specs: specs.sort(), removedSpecs: removedSpecs.sort() };
}

module.exports = { selectSpecs, selectStaleSpecs, hashSpecInputs };
