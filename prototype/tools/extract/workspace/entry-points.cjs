/*
 * The entry points of one library (docs/MULTI-LIBRARY.md 2.3). Each ng-package.json under the library
 * root is one entry point (ng-packagr and APF rule); `package.json` with an `ngPackage` key counts too.
 *   - the entry file is `lib.entryFile` (ng-packagr default `src/public-api.ts`); never a guessed name;
 *   - the import path is the package name for the root, `<package>/<sub-folder>` for the others;
 *   - a folder that is the root of another library is that library's (a nested package);
 *   - sorted by import path, so the primary entry point is first.
 * An entry point: { importPath, subPath ('' for the primary), folder, entryFile } (absolute paths).
 */
const fs = require('fs');
const path = require('path');
const { readJsonFile } = require('./read-json.cjs');
const { isSkipped, toPosix } = require('./angular-projects.cjs');

const DEFAULT_ENTRY_FILE = 'src/public-api.ts';

/** The ng-packagr config of a folder: ng-package.json, else `ngPackage` in package.json; null when none. */
function readNgPackage(folder, ngPackageFile = null) {
  const file = ngPackageFile || path.join(folder, 'ng-package.json');
  const fromFile = readJsonFile(file);
  if (fromFile) return fromFile;
  const packageJson = readJsonFile(path.join(folder, 'package.json'));
  return packageJson && packageJson.ngPackage ? packageJson.ngPackage : null;
}

/** True when the folder is an ng-packagr entry point (or the library root of one). */
const isEntryFolder = (folder) => !!readNgPackage(folder);

/** The entry file of an ng-packagr config, relative to its folder. */
const entryFileOf = (ngPackage) => ((ngPackage && ngPackage.lib) || {}).entryFile || DEFAULT_ENTRY_FILE;

/** The sub-folders of the library root that hold an ng-package.json (secondary entry points). */
function findSecondaryFolders(root, otherRoots) {
  const found = [];
  const visit = (folder) => {
    for (const dirent of fs.readdirSync(folder, { withFileTypes: true })) {
      const child = path.join(folder, dirent.name);
      if (!dirent.isDirectory() || isSkipped(dirent.name) || otherRoots.has(child)) continue;
      if (fs.existsSync(path.join(child, 'ng-package.json'))) found.push(child);
      visit(child);
    }
  };
  visit(root);
  return found;
}

/**
 * @param root         the library root (absolute)
 * @param packageName  the import name of the package
 * @param options.otherRoots     roots of the other libraries (a nested package is not an entry point here)
 * @param options.ngPackageFile  the ng-package file of the root (angular.json `options.project`), when not the default
 * @param options.primaryEntry   the primary entry file (config `library.entry`), when the config gives it
 */
function listEntryPoints(root, packageName, { otherRoots = new Set(), ngPackageFile = null, primaryEntry = null } = {}) {
  const primary = {
    importPath: packageName,
    subPath: '',
    folder: root,
    entryFile: primaryEntry || path.join(root, entryFileOf(readNgPackage(root, ngPackageFile))),
  };
  const secondary = findSecondaryFolders(root, otherRoots).map((folder) => {
    const subPath = toPosix(path.relative(root, folder));
    return { importPath: `${packageName}/${subPath}`, subPath, folder, entryFile: path.join(folder, entryFileOf(readNgPackage(folder))) };
  });
  return [primary, ...secondary.sort((first, second) => first.importPath.localeCompare(second.importPath))];
}

module.exports = { listEntryPoints, readNgPackage, isEntryFolder, DEFAULT_ENTRY_FILE };
