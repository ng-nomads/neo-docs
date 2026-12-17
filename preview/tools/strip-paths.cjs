/**
 * Removes the absolute folders of the build machine from the text of a preview build.
 * Why: Angular writes the file path of each component style into the code (`angular:styles/component:
 * scss;<hash>;<absolute path of the .ts file>`). Published, that leaks the home folder, the user
 * name and the project folders of the developer, or the runner path of CI. The hash in the id keeps
 * it unique, so the path only needs to be readable. The result:
 *   a file of a library          -> `<library>/src/lib/button/button.component.ts` (relative to the library root)
 *   a file of the preview app    -> `<preview>/src/app/...`
 *   any other path of the machine -> `<path>/<file name>` (home, tmp, workspace, other roots)
 * A relative source comment (`/* ../../../lib/x.scss *\/`) is resolved from the preview app folder first.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const TEXT_FILE = /\.(html|js|ts|css|json|map|txt|svg)$/;
const MIN_LENGTH = 4;
const PATH_REST = '(?:[\\\\/][^\\s"\'`*;<>()\\]\\[,|]*)?';

/** A folder and its real path (a symlinked tmp folder, `/var` -> `/private/var` on macOS). */
function withRealPath(folder) {
  const real = fs.existsSync(folder) ? fs.realpathSync(folder) : folder;
  return real === folder ? [folder] : [folder, real];
}

const clean = (folder) => folder.replace(/[\\/]+$/, '');
const unique = (list) => [...new Set(list)].filter((folder) => folder.length >= MIN_LENGTH);
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The root folders of the libraries that a config names (the library, or every library of the plan) and the workspace root. */
function libraryRootsOf(config) {
  try {
    const plan = config.isMultiLibrary ? config.libraryPlan() : null;
    return [config.libraryRoot, ...(plan ? [plan.workspaceRoot, ...plan.libraries.map((library) => library.rootDir)] : [])].filter(Boolean);
  } catch {
    return [config.libraryRoot].filter(Boolean);
  }
}

/**
 * @param libraryRoots the library root folders (`<library>/`)
 * @param previewRoots the preview app folders (`<preview>/`)
 * @param otherRoots   workspace, cache and other folders of this build (`<path>/<file name>`)
 * @returns the rules, longest folder first among the owners
 */
function pathRoots({ libraryRoots = [], previewRoots = [], otherRoots = [] } = {}) {
  const owners = [...libraryRoots.flatMap((root) => withRealPath(root).map((r) => ({ root: clean(r), to: '<library>' }))),
    ...previewRoots.flatMap((root) => withRealPath(root).map((r) => ({ root: clean(r), to: '<preview>' })))]
    .filter((item) => item.root.length >= MIN_LENGTH).sort((a, b) => b.root.length - a.root.length);
  const others = unique([...otherRoots, process.cwd(), os.tmpdir(), os.homedir()].filter(Boolean).flatMap(withRealPath).map(clean)).map((root) => ({ root, to: null }));
  const base = previewRoots[0] ? [{ base: previewRoots[0] }] : [];
  return [...base, ...owners, ...others];
}

/** Every spelling of a folder in text: native and forward slashes, and escaped backslashes (JSON, JS strings). */
const spellings = (root) => [...new Set([root, root.split('\\').join('/'), root.split('\\').join('\\\\')])];

/** One rule on a text. An owner folder keeps the path below it; another folder keeps the file name only. */
function applyRule(text, { root, to }) {
  return spellings(root).reduce((result, spelling) => {
    const pattern = new RegExp(`${escapeRegExp(spelling)}(${PATH_REST})`, 'g');
    return result.replace(pattern, (match, rest) => {
      if (to) return `${to}${rest.split('\\\\').join('/').split('\\').join('/')}`;
      const name = rest.split(/\\+|\//).filter(Boolean).pop();
      return name ? `<path>/${name}` : '<path>';
    });
  }, text);
}

/** A relative `../` path in a source comment (`/* ../../../lib/x.scss *\/`) is made absolute from the Angular workspace first, then stripped like any path. */
const RELATIVE_COMMENT = /\/\* ((?:\.\.\/)+[^\s*]*) \*\//g;

/** The text without the given folders. */
function stripPaths(text, rules) {
  const base = rules.find((rule) => rule.base);
  const own = rules.filter((rule) => !rule.base);
  const fromBase = (relative) => {
    const absolute = path.resolve(base.base, relative);
    const stripped = own.reduce(applyRule, absolute);
    return stripped === absolute ? `<path>/${path.basename(absolute)}` : stripped;
  };
  const absolute = base ? text.replace(RELATIVE_COMMENT, (_, relative) => `/* ${fromBase(relative)} */`) : text;
  return own.reduce(applyRule, absolute);
}

/** Strips every text file of a folder in place. Returns the number of changed files. */
function stripFolder(folder, rules, listFiles) {
  return listFiles(folder).filter((file) => TEXT_FILE.test(file)).filter((file) => {
    const full = path.join(folder, file);
    const text = fs.readFileSync(full, 'utf8');
    const stripped = stripPaths(text, rules);
    if (stripped !== text) fs.writeFileSync(full, stripped);
    return stripped !== text;
  }).length;
}

module.exports = { pathRoots, stripPaths, stripFolder, libraryRootsOf, TEXT_FILE };
