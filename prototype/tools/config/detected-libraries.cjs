/*
 * Config forms B and C (docs/MULTI-LIBRARY.md 3.1): find the libraries of the workspace, keep the ones
 * that `libraries.include` / `exclude` name, sort them by `order`, then apply `libraries.settings`:
 * a setting with `root` for a package that detection does not see adds it by hand; `entry`, `sourceDir`,
 * `slug`, `title` and `description` change the library; the other keys change its docs options.
 */
const fs = require('fs');
const path = require('path');
const { detectLibraries, finishLibraries } = require('../extract/workspace/find-libraries.cjs');
const { readJsonFile } = require('../extract/workspace/read-json.cjs');
const { listEntryPoints } = require('../extract/workspace/entry-points.cjs');
const { assignSlugs } = require('../extract/workspace/library-slugs.cjs');
const { selectLibraries } = require('./match-package.cjs');
const { mergeLibrarySettings } = require('./merge-settings.cjs');

const toPosix = (file) => file.split(path.sep).join('/');

/** A library that only the config names (`settings.<package>.root`). */
function manualLibrary(workspaceRoot, name, setting) {
  const rootDir = path.resolve(workspaceRoot, setting.root);
  const packageJson = readJsonFile(path.join(rootDir, 'package.json')) || {};
  return {
    name, version: packageJson.version || '0.0.0', description: packageJson.description || null, project: name,
    root: toPosix(path.relative(workspaceRoot, rootDir)), rootDir, ngPackageFile: null, tsConfig: null, selectorPrefix: null,
    dependencies: Object.keys({ ...packageJson.dependencies, ...packageJson.peerDependencies }), isManual: true,
  };
}

/** The default source folder: `lib/` next to the primary entry file when it exists, else the entry file folder. */
function defaultSourceDir(entryFile) {
  const lib = path.join(path.dirname(entryFile), 'lib');
  return fs.existsSync(lib) ? lib : path.dirname(entryFile);
}

/** The layout of one library with its settings applied. */
function applySettings(library, { raw, settings, workspaceRoot, configDir, slugByName }) {
  const setting = settings[library.name] || {};
  if (setting.entry) library.entryPoints[0] = { ...library.entryPoints[0], entryFile: path.join(library.rootDir, setting.entry) };
  const folders = { lib: library.rootDir, workspace: workspaceRoot, config: configDir };
  return {
    slug: library.slug,
    name: library.name,
    version: library.version,
    title: setting.title || library.name,
    description: setting.description || library.description || null,
    root: library.root,
    rootDir: library.rootDir,
    sourceDir: setting.sourceDir ? path.join(library.rootDir, setting.sourceDir) : defaultSourceDir(library.entryPoints[0].entryFile),
    entryPoints: library.entryPoints,
    dependsOn: library.dependencies.filter((name) => slugByName.has(name) && name !== library.name).map((name) => slugByName.get(name)),
    selectorPrefix: library.selectorPrefix,
    tsConfig: library.tsConfig,
    settings: mergeLibrarySettings(raw, setting, folders),
  };
}

/**
 * @param raw      the config (forms B and C)
 * @param options  { workspaceRoot, configDir }
 * @returns {{ detectedFrom, libraries, skipped, warnings, knownNames }}
 */
function readDetectedLibraries(raw, { workspaceRoot, configDir }) {
  const rules = raw.libraries || {};
  const settings = rules.settings || {};
  const detected = detectLibraries(workspaceRoot);
  const detectedNames = new Set(detected.libraries.map((library) => library.name));
  const manual = Object.entries(settings).filter(([name, setting]) => !detectedNames.has(name) && setting && setting.root)
    .map(([name, setting]) => manualLibrary(workspaceRoot, name, setting));
  if (manual.length) {
    manual.forEach((library) => { library.entryPoints = listEntryPoints(library.rootDir, library.name); });
    finishLibraries([...detected.libraries, ...manual]);
  }
  const { kept, warnings } = selectLibraries([...detected.libraries, ...manual], rules);
  assignSlugs(kept, new Map(Object.entries(settings).filter(([, setting]) => setting && setting.slug).map(([name, setting]) => [name, setting.slug])));
  const slugByName = new Map(kept.map((library) => [library.name, library.slug]));
  const context = { raw, settings, workspaceRoot, configDir, slugByName };
  return {
    detectedFrom: manual.length && !detected.libraries.length ? 'config' : detected.detectedFrom,
    libraries: kept.map((library) => applySettings(library, context)),
    skipped: detected.skipped,
    warnings,
    /** Every package name found (also the ones that include / exclude leave out). */
    knownNames: [...detectedNames, ...manual.map((library) => library.name)],
  };
}

module.exports = { readDetectedLibraries, defaultSourceDir };
