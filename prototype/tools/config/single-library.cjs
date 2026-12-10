/*
 * Config form A (docs/MULTI-LIBRARY.md 3.1): `library: { root, entry, sourceDir, importName }`. One
 * library, no discovery. `library.root` is the workspace root; the paths keep their meaning.
 * The package root is the nearest folder above `library.entry` with an ng-package.json (or `ngPackage`
 * in package.json); its package.json gives the name and version, and its ng-package.json files give
 * the entry points. `library.entry` is the primary entry file (the config wins over `lib.entryFile`).
 * When no such folder exists, the package.json of `library.root` is the package when its name is `importName`.
 * A library with no ng-package.json (a test fixture) has one entry point: `library.entry`.
 */
const fs = require('fs');
const path = require('path');
const { readJsonFile } = require('../extract/workspace/read-json.cjs');
const { listEntryPoints, isEntryFolder } = require('../extract/workspace/entry-points.cjs');
const { defaultSlug } = require('../extract/workspace/library-slugs.cjs');

const isInside = (folder, root) => folder === root || folder.startsWith(root + path.sep);

/** The nearest folder from `start` up to `workspaceRoot` that the test accepts, or null. */
function findUp(start, workspaceRoot, test) {
  for (let folder = start; isInside(folder, workspaceRoot); folder = path.dirname(folder)) {
    if (test(folder)) return folder;
    if (folder === workspaceRoot) break;
  }
  return null;
}

/** The package root: the ng-packagr folder above the entry file, else the package.json folder above the source folder. */
function findPackageRoot(entryFile, sourceDir, workspaceRoot) {
  return findUp(path.dirname(entryFile), workspaceRoot, isEntryFolder)
    || findUp(sourceDir, workspaceRoot, (folder) => fs.existsSync(path.join(folder, 'package.json')) && folder !== workspaceRoot)
    || null;
}

/** The workspace root when its package.json is the library's own (its name is `importName`, or no importName is set). */
function findRootPackage(workspaceRoot, importName) {
  const packageJson = readJsonFile(path.join(workspaceRoot, 'package.json'));
  return packageJson && packageJson.name && (!importName || packageJson.name === importName) ? workspaceRoot : null;
}

/**
 * @param raw     the config (form A)
 * @param folders.libraryRoot  the workspace root (`library.root`, or the --root / test value)
 * @param folders.sourceDir    `library.sourceDir` as an absolute path (or the test value)
 * @returns one library layout (see library-plan.cjs)
 */
function readSingleLibrary(raw, { libraryRoot, sourceDir }) {
  const library = raw.library || {};
  const entryFile = library.entry ? path.join(libraryRoot, library.entry) : path.join(sourceDir, '../public-api.ts');
  const packageRoot = findPackageRoot(entryFile, sourceDir, libraryRoot) || findRootPackage(libraryRoot, library.importName);
  const packageJson = (packageRoot && readJsonFile(path.join(packageRoot, 'package.json'))) || {};
  const name = packageJson.name || library.importName || 'library';
  const importName = library.importName || name;
  const entryPoints = packageRoot && isEntryFolder(packageRoot)
    ? listEntryPoints(packageRoot, importName, { primaryEntry: entryFile })
    : [{ importPath: importName, subPath: '', folder: packageRoot || sourceDir, entryFile }];
  const rootDir = packageRoot || sourceDir;
  return {
    slug: defaultSlug(name),
    name,
    version: packageJson.version || '0.0.0',
    title: name,
    description: packageJson.description || null,
    root: path.relative(libraryRoot, rootDir).split(path.sep).join('/'),
    rootDir,
    sourceDir,
    entryPoints,
    dependsOn: [],
    selectorPrefix: null,
    settings: raw,
  };
}

module.exports = { readSingleLibrary, findPackageRoot };
