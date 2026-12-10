/**
 * The folders that no neo-docs scan enters: `node_modules` (owner rule, 2026-12-09) and dot folders
 * (`.git`, `.angular`, `.cache`). A walk skips them by name, so it never reads them and filters later.
 * `BUILT_IN_EXCLUDE` is the same rule as a glob. Config `exclude` lists add to it; they never replace it.
 * Inside `withSharedWalk(run)` (one extract run) each folder is read from disk once: the program, the
 * examples files, the docs files and the per-component reads (docs, stories) use the same listing.
 */
const fs = require('fs');
const path = require('path');

const PACKAGE_FOLDER = 'node_modules';
const BUILT_IN_EXCLUDE = Object.freeze([`**/${PACKAGE_FOLDER}/**`]);
const PACKAGE_PATH = /(^|[\\/])node_modules([\\/]|$)/;

/** True for a folder name that a scan does not enter. */
const isSkippedFolder = (name) => name === PACKAGE_FOLDER || name.startsWith('.');

/** True when a file path goes through a node_modules folder. */
const isInPackageFolder = (filePath) => PACKAGE_PATH.test(filePath);

/** The built-in excludes, then the user excludes (no duplicates). */
const withBuiltInExclude = (userExclude = []) => [...new Set([...BUILT_IN_EXCLUDE, ...userExclude])];

/** Folder -> its entries (fs.Dirent list), only while a shared walk runs. */
let sharedListings = null;

/** The entries of one folder (fs.Dirent), from the shared walk when one runs. */
function readFolder(folder) {
  if (!sharedListings) return fs.readdirSync(folder, { withFileTypes: true });
  if (!sharedListings.has(folder)) sharedListings.set(folder, fs.readdirSync(folder, { withFileTypes: true }));
  return sharedListings.get(folder);
}

/** The file and folder names of one folder, in the order of fs.readdirSync. */
const readFolderNames = (folder) => readFolder(folder).map((dirent) => dirent.name);

/** Runs `run` with one shared listing per folder. The files must not change while it runs. */
function withSharedWalk(run) {
  const outer = sharedListings;
  sharedListings = outer || new Map();
  try {
    return run();
  } finally {
    sharedListings = outer;
  }
}

/**
 * Every file below `folder` that `keep(filePath, name)` accepts. It does not enter a skipped folder.
 * A missing folder gives an empty list.
 */
function listFiles(folder, keep = () => true) {
  const found = [];
  const visit = (current) => {
    for (const dirent of readFolder(current)) {
      const filePath = path.join(current, dirent.name);
      if (dirent.isDirectory()) {
        if (!isSkippedFolder(dirent.name)) visit(filePath);
      } else if (keep(filePath, dirent.name)) {
        found.push(filePath);
      }
    }
  };
  if (fs.existsSync(folder)) visit(folder);
  return found;
}

module.exports = { BUILT_IN_EXCLUDE, isSkippedFolder, isInPackageFolder, withBuiltInExclude, listFiles, readFolderNames, withSharedWalk };
