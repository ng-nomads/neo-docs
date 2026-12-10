/**
 * Which markdown files of the library are guides. The `guides.include` globs pick files under
 * library.root, the `guides.exclude` globs drop files, and a file that is a component doc (a `.md`
 * next to a documented component) is always dropped: it shows on its component page.
 *
 * The walk only enters folders that an include glob can reach (`docs/**\/*.md` enters `docs/` only),
 * and never a folder that an exclude glob drops as a whole (`**\/node_modules/**`) or `.git`.
 * A pattern that matches nothing is reported, so a typo is not silent.
 * A pattern or file that starts with `{config}/` is in the folder of the config file, not in the
 * library (docs that a team keeps next to its neo-docs config). Its file names keep the prefix.
 */
const fs = require('fs');
const path = require('path');
const { globToRegExp } = require('../select/component-filter.cjs');

const CONFIG_PREFIX = '{config}/';

/** The folder of a pattern or a file name, and the name without its prefix. */
function rootOf(name, roots) {
  const isConfig = name.startsWith(CONFIG_PREFIX);
  return { dir: isConfig ? roots.configDir : roots.libraryRoot, prefix: isConfig ? CONFIG_PREFIX : '', rest: isConfig ? name.slice(CONFIG_PREFIX.length) : name };
}

/** The absolute path of a guide file name. */
const fileOnDisk = (file, roots) => path.join(rootOf(file, roots).dir, rootOf(file, roots).rest);

/**
 * Folders that are never docs: node_modules (also with a custom exclude, select/skip-folders.cjs) and
 * `.git`. Other dot folders stay reachable: `.github/CONTRIBUTING.md` is a common place.
 */
const SKIPPED_FOLDERS = new Set(['.git', 'node_modules']);

/** The folder part of a glob before its first wildcard, and whether the glob can go deeper. */
function reachOf(pattern) {
  const parts = pattern.split('/');
  const firstWild = parts.findIndex((part) => /[*?]/.test(part));
  const fixed = firstWild < 0 ? parts.slice(0, -1) : parts.slice(0, firstWild);
  const rest = firstWild < 0 ? [] : parts.slice(firstWild);
  return { prefix: fixed.join('/'), isDeep: rest.length > 1 || rest.some((part) => part.includes('**')) };
}

/** True when the walk must enter `folder` (relative, '' for the root) to reach a file of a glob. */
function canReach(folder, reaches) {
  return reaches.some(({ prefix, isDeep }) => {
    if (folder === prefix || `${prefix}/`.startsWith(`${folder}/`)) return true;
    return isDeep && (prefix === '' || folder.startsWith(`${prefix}/`));
  });
}

/** Every `.md` file (relative path) under the root that the include globs can reach. */
function walkMarkdown(root, include, exclude) {
  const reaches = include.map(reachOf);
  const dropsFolder = exclude.filter((pattern) => pattern.endsWith('/**')).map(globToRegExp);
  const files = [];
  const visit = (folder) => {
    const absolute = path.join(root, folder);
    for (const dirent of fs.readdirSync(absolute, { withFileTypes: true })) {
      const relative = folder ? `${folder}/${dirent.name}` : dirent.name;
      if (dirent.isDirectory()) {
        const isDropped = SKIPPED_FOLDERS.has(dirent.name) || dropsFolder.some((expression) => expression.test(`${relative}/x`));
        if (!isDropped && canReach(relative, reaches)) visit(relative);
      } else if (dirent.isFile() && dirent.name.endsWith('.md')) files.push(relative);
    }
  };
  if (fs.existsSync(root)) visit('');
  return files.sort();
}

/** The markdown files of both roots that the include globs can reach, with their prefix. */
function candidatesOf(roots, rules) {
  return ['', CONFIG_PREFIX].flatMap((prefix) => {
    const ofRoot = (list) => list.filter((pattern) => rootOf(pattern, roots).prefix === prefix).map((pattern) => rootOf(pattern, roots).rest);
    const include = ofRoot(rules.include);
    if (!include.length || (prefix && !roots.configDir)) return [];
    return walkMarkdown(rootOf(prefix, roots).dir, include, ofRoot(rules.exclude)).map((file) => prefix + file);
  });
}

/**
 * @param options { roots: { libraryRoot, configDir }, rules: { include, exclude, userExclude }, componentDocs: Set<string> }
 *   componentDocs: the component doc files, relative to libraryRoot
 * @returns {{ files: string[], problems: string[] }} the guide files (relative, sorted) and the warnings
 */
function selectGuides({ roots, rules, componentDocs = new Set() }) {
  const candidates = candidatesOf(roots, rules);
  const includes = rules.include.map((pattern) => ({ pattern, expression: globToRegExp(pattern), isUsed: false }));
  const excludes = rules.exclude.map((pattern) => ({ pattern, expression: globToRegExp(pattern), isUsed: false }));
  const markUsed = (list, file) => list.filter((rule) => rule.expression.test(file)).map((rule) => { rule.isUsed = true; return rule; });
  const files = candidates.filter((file) => {
    if (!markUsed(includes, file).length) return false;
    if (markUsed(excludes, file).length) return false;
    return !componentDocs.has(file);
  });
  const userInclude = new Set(rules.userInclude || rules.include);
  const userExclude = new Set(rules.userExclude || []);
  const problems = [
    ...includes.filter((rule) => !rule.isUsed && userInclude.has(rule.pattern)).map((rule) => `guides: the include pattern "${rule.pattern}" matches no markdown file`),
    ...excludes.filter((rule) => !rule.isUsed && userExclude.has(rule.pattern)).map((rule) => `guides: the exclude pattern "${rule.pattern}" removes no file`),
  ];
  return { files, problems };
}

/**
 * The folders that dev mode watches for guide changes: the fixed part of each include glob.
 * @returns {{ folder: string, isRecursive: boolean }[]} absolute folders
 */
function guideWatchFolders(roots, include) {
  const byFolder = new Map();
  include.forEach((pattern) => {
    const root = rootOf(pattern, roots);
    const { prefix, isDeep } = reachOf(root.rest);
    const folder = path.join(root.dir, prefix);
    byFolder.set(folder, byFolder.get(folder) || isDeep);
  });
  return [...byFolder.entries()].filter(([folder]) => fs.existsSync(folder)).map(([folder, isRecursive]) => ({ folder, isRecursive }));
}

/**
 * The component doc files of the extracted entries, relative to the library root.
 * @param entries library entries (`path` relative to sourceDir, `docs[].file`)
 */
function componentDocFiles(entries, { libraryRoot, sourceDir }) {
  const files = entries.flatMap((entry) => (entry.docs || []).map((doc) => path.join(sourceDir, path.dirname(entry.path), doc.file)));
  return new Set(files.map((file) => path.relative(libraryRoot, file).split(path.sep).join('/')));
}

module.exports = { selectGuides, guideWatchFolders, componentDocFiles, fileOnDisk, rootOf, reachOf, CONFIG_PREFIX };
