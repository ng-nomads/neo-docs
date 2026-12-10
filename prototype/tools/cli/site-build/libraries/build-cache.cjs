/**
 * The build cache of `neo-docs build --cache <folder>` (docs/MULTI-LIBRARY.md 8.4). A cache entry is a
 * complete built site folder. The same input gives the same bytes, so a hit is a copy of the folder
 * that a fresh build would write.
 *
 *   <cache>/site/<key>/      the site of all libraries (the one-site build)
 *   <cache>/split/<slug>/<key>/   the site of one library (`--split`)
 *
 * Key of a site (SHA-256 of): the neo-docs code (tools, preview app, shell), the TypeScript and
 * Angular versions of the modules root, the config text and the `--library` values, the files of the
 * workspace (no node_modules, dist or dot folders) and of the config folder.
 * Key of one library (`--split`): the same code, versions and config, the files of the library root,
 * the keys of the libraries in its `dependsOn` (so a change in `ui-core` gives `ui-forms` a new key),
 * and the list of all libraries (slug, name, version, title), because each split site links the others.
 * Only an entry that is complete is used: a build writes `<key>.partial/` and renames it at the end.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const NEO_DOCS = path.join(__dirname, '../../../../..');
/** The neo-docs code that makes a site. Test fixtures and tests are not part of it. */
const CODE_FOLDERS = ['prototype/js', 'prototype/css', 'prototype/tools', 'preview/src', 'preview/tools'];
const CODE_FILES = ['prototype/index.html', 'preview/angular.json', 'preview/tsconfig.json', 'package.json'];
const SKIPPED = /(^|\/)(node_modules|dist|fixtures|coverage)(\/|$)|(^|\/)\.[^/]+|\.test\.(c|m)?js$/;

/** Output folders of this run (the site, the cache): never part of a key, even inside a hashed folder. */
const outputFolders = new Set();

/** Every file below a folder (relative, sorted), without the skipped folders. */
function listSourceFiles(folder, skipped = SKIPPED) {
  const files = [];
  const walk = (current) => fs.readdirSync(current, { withFileTypes: true }).forEach((item) => {
    const full = path.join(current, item.name);
    const relative = path.relative(folder, full).split(path.sep).join('/');
    if (skipped.test(relative) || outputFolders.has(full)) return;
    if (item.isDirectory()) walk(full);
    else if (item.isFile()) files.push(relative);
  });
  if (fs.existsSync(folder)) walk(folder);
  return files.sort();
}

function hashFolder(hash, folder, skipped) {
  listSourceFiles(folder, skipped).forEach((file) => hash.update(`${file}\n`).update(fs.readFileSync(path.join(folder, file))));
  return hash;
}

let codeHash = null;
/** A hash of the neo-docs code (made once per process). */
function neoDocsCodeHash() {
  if (codeHash) return codeHash;
  const hash = crypto.createHash('sha256');
  CODE_FOLDERS.forEach((folder) => hashFolder(hash.update(`${folder}/\n`), path.join(NEO_DOCS, folder)));
  CODE_FILES.forEach((file) => hash.update(`${file}\n`).update(fs.readFileSync(path.join(NEO_DOCS, file))));
  codeHash = hash.digest('hex');
  return codeHash;
}

const versionOf = (modulesRoot, name) => {
  try { return JSON.parse(fs.readFileSync(path.join(modulesRoot, 'node_modules', name, 'package.json'), 'utf8')).version; } catch { return 'none'; }
};

/**
 * The parts that every key has: code, versions, config text and the `--library` values.
 * @param filter the `--library` values; a split site is the same for any filter (one extract of all libraries)
 */
function baseHash(config, plan, filter) {
  return crypto.createHash('sha256').update(neoDocsCodeHash())
    .update(`typescript ${versionOf(plan.modulesRoot, 'typescript')} angular ${versionOf(plan.modulesRoot, '@angular/core')}\n`)
    .update(fs.readFileSync(config.file)).update(JSON.stringify(filter));
}

/** Folders that a key never reads (the output folder and the cache folder of this run). */
function skipOutputFolders(...folders) {
  folders.filter(Boolean).forEach((folder) => outputFolders.add(path.resolve(folder)));
}

/** The key of the site of all libraries. */
function siteKey(config) {
  const plan = config.libraryPlan();
  const hash = baseHash(config, plan, config.libraryFilter || []);
  hashFolder(hash.update('workspace\n'), plan.workspaceRoot);
  hashFolder(hash.update('config folder\n'), path.dirname(config.file));
  return hash.digest('hex').slice(0, 24);
}

/** slug -> key of each library of the plan (all libraries, so `dependsOn` keys are known). */
function libraryKeys(config) {
  const plan = config.libraryPlan();
  const libraries = plan.allLibraries || plan.libraries;
  const siteList = JSON.stringify(libraries.map((library) => [library.slug, library.name, library.version, library.title]));
  const keys = new Map();
  const keyOf = (library) => {
    if (keys.has(library.slug)) return keys.get(library.slug);
    keys.set(library.slug, 'pending');
    const hash = baseHash(config, plan, []).update(siteList);
    hashFolder(hash.update(`library ${library.slug}\n`), library.rootDir);
    hashFolder(hash.update('config folder\n'), path.dirname(config.file));
    library.dependsOn.forEach((slug) => hash.update(`uses ${slug} ${keyOf(libraries.find((item) => item.slug === slug))}\n`));
    keys.set(library.slug, hash.digest('hex').slice(0, 24));
    return keys.get(library.slug);
  };
  libraries.forEach(keyOf);
  return Object.fromEntries(keys);
}

/** Copies a cache entry into `target`. Returns false when there is none. */
function restoreEntry(entryDir, target) {
  if (!fs.existsSync(entryDir)) return false;
  fs.rmSync(target, { recursive: true, force: true });
  fs.cpSync(entryDir, target, { recursive: true });
  return true;
}

/** Stores a built folder as a cache entry (complete or not at all). */
function storeEntry(source, entryDir) {
  const partial = `${entryDir}.partial`;
  fs.rmSync(partial, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(entryDir), { recursive: true });
  fs.cpSync(source, partial, { recursive: true });
  fs.rmSync(entryDir, { recursive: true, force: true });
  fs.renameSync(partial, entryDir);
}

module.exports = { siteKey, libraryKeys, skipOutputFolders, restoreEntry, storeEntry, listSourceFiles, neoDocsCodeHash };
