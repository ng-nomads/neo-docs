/**
 * Which library files belong to which docs entry. An entry's `path` in library.json is relative
 * to library.sourceDir. The files of an entry are the files in the folder of that path:
 * - own files: the .ts, .html, .scss and .css files (not the specs, stories or barrel files);
 * - spec files: the *.spec.ts files.
 * A folder can hold many entries (a `directives/` folder). Then an entry keeps only the files
 * with its own base name (the part before the first dot): `error.directive.ts` and its spec go to
 * the error directive, not to every directive in the folder. A component and its directive with
 * one base name (`tooltip.component.ts`, `tooltip.directive.ts`) still share the files.
 * All paths are library-relative (library-paths.cjs).
 */
const fs = require('fs');
const path = require('path');
const { toPosix } = require('../run/library-paths.cjs');

const OWN_FILE = /\.(ts|html|scss|css)$/;
const SPEC_FILE = /\.spec\.ts$/;
/** Specs, stories, docs sidecars and barrel files are not the component's own code. */
const NOT_OWN = /\.(spec|stories|docs)\.ts$|^(public-api|index)\.ts$/;

/** The file names in a folder; [] when it does not exist. */
function listFolder(folder) {
  try {
    return fs.readdirSync(folder, { withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => entry.name);
  } catch {
    return [];
  }
}

/** Splits the names of one folder into own files and spec files. */
function sortFolderFiles(folder, names) {
  const files = { folder, ownFiles: [], specFiles: [] };
  names.slice().sort().forEach((name) => {
    const file = folder ? `${folder}/${name}` : name;
    if (SPEC_FILE.test(name)) files.specFiles.push(file);
    else if (OWN_FILE.test(name) && !NOT_OWN.test(name)) files.ownFiles.push(file);
  });
  return files;
}

/** `error.directive.spec.ts` -> `error`. */
const baseNameOf = (file) => path.basename(file).split('.')[0];

/** In a folder with more than one base name, keeps only the files of the entry's base name. */
function narrowToEntry(files, entryPath) {
  const names = new Set([...files.ownFiles, ...files.specFiles].map(baseNameOf));
  if (names.size < 2) return files;
  const base = baseNameOf(entryPath);
  const isOwn = (file) => baseNameOf(file) === base;
  return { folder: files.folder, ownFiles: files.ownFiles.filter(isOwn), specFiles: files.specFiles.filter(isOwn) };
}

/**
 * @param entries the docs entries (each with `id` and `path`)
 * @param options.libraryRoot, options.sourceDir absolute folders
 * @param options.list (folder) => names; fs by default (tests give a fake one)
 * @returns Map of entry id -> { folder, ownFiles, specFiles }
 */
function mapComponents(entries, { libraryRoot, sourceDir, list = listFolder }) {
  const map = new Map();
  entries.filter((entry) => entry.path).forEach((entry) => {
    const folder = path.dirname(path.join(sourceDir, entry.path));
    const relativeFolder = toPosix(path.relative(libraryRoot, folder));
    map.set(entry.id, narrowToEntry(sortFolderFiles(relativeFolder, list(folder)), entry.path));
  });
  return map;
}

/** The ids of the entries that own a library-relative file (own file or spec). */
function entriesOfFile(file, componentMap) {
  const ids = [];
  componentMap.forEach((files, id) => {
    if (files.ownFiles.includes(file) || files.specFiles.includes(file)) ids.push(id);
  });
  return ids;
}

module.exports = { mapComponents, entriesOfFile, sortFolderFiles };
