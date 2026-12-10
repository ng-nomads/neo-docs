/**
 * The scratch set-up of the quality check. The library repo is read-only, and this check edits
 * and formats files, so it works on a copy:
 * - .cache/live-checks/quality/library: the library without node_modules and build output; its
 *   node_modules is a link to the real one (nothing is installed);
 * - .cache/live-checks/quality/site: the shell files (links to prototype/) with its own data/;
 * - .cache/live-checks/quality/config/neo-docs.config.json: the trial config with library.root
 *   on the copy, the data in the scratch site, and a `quality` block that the check changes.
 * Every path of the trial config is made absolute, so the config can live in another folder.
 */
const fs = require('fs');
const path = require('path');
const { readConfig, CACHE, ROOT } = require('../../../../../preview/tools/read-config.cjs');
const { storeFolderOf } = require('../../../quality/run/quality-store.cjs');

const SCRATCH = path.join(CACHE, 'live-checks/quality');
const NOT_COPIED = new Set(['node_modules', '.git', '.angular', 'dist', 'coverage']);
const SHELL_FILES = ['index.html', 'js', 'css', 'preview'];

/** The trial config with absolute paths (`library.root`, data, docs, examples, preview files). */
function absoluteConfig(trial, libraryRoot, dataDir) {
  const raw = JSON.parse(JSON.stringify(trial.raw));
  const base = path.dirname(trial.file);
  const absolute = (value) => (typeof value === 'string' && !value.startsWith('{') ? path.resolve(base, value) : value);
  raw.library.root = libraryRoot;
  raw.data = path.join(dataDir, 'library.json');
  raw.site = { ...(raw.site || {}), sidecarData: path.join(dataDir, 'sidecars.js'), layout: trial.layout };
  ['sidecars', 'examples'].forEach((key) => { raw[key] = absolute(raw[key]); });
  if (raw.docs) raw.docs.sidecars = absolute(raw.docs.sidecars);
  ['providers', 'stubs', 'outputPath'].forEach((key) => { raw.preview[key] = absolute(raw.preview[key]); });
  return raw;
}

/** Makes a fresh scratch copy. Returns its paths and writeConfig(quality). */
function makeScratch() {
  const trial = readConfig();
  fs.rmSync(SCRATCH, { recursive: true, force: true });
  const libraryRoot = path.join(SCRATCH, 'library');
  fs.cpSync(trial.libraryRoot, libraryRoot, { recursive: true, filter: (source) => !NOT_COPIED.has(path.basename(source)) });
  fs.symlinkSync(path.join(trial.libraryRoot, 'node_modules'), path.join(libraryRoot, 'node_modules'), 'junction');
  const siteRoot = path.join(SCRATCH, 'site');
  fs.mkdirSync(path.join(siteRoot, 'data'), { recursive: true });
  SHELL_FILES.forEach((name) => fs.symlinkSync(path.join(ROOT, 'prototype', name), path.join(siteRoot, name)));
  const configFile = path.join(SCRATCH, 'config/neo-docs.config.json');
  fs.mkdirSync(path.dirname(configFile), { recursive: true });
  const base = absoluteConfig(trial, libraryRoot, path.join(siteRoot, 'data'));
  fs.rmSync(storeFolderOf(libraryRoot), { recursive: true, force: true });
  return {
    libraryRoot,
    siteRoot,
    configFile,
    sourceDir: path.join(libraryRoot, trial.raw.library.sourceDir),
    /** Writes the config with this `quality` block (undefined: no block, quality off). */
    writeConfig(quality, extra = {}) {
      fs.writeFileSync(configFile, JSON.stringify({ ...base, ...extra, quality }, null, 1));
    },
    remove() {
      fs.rmSync(storeFolderOf(libraryRoot), { recursive: true, force: true });
      fs.rmSync(SCRATCH, { recursive: true, force: true });
    },
  };
}

module.exports = { makeScratch, SCRATCH };
