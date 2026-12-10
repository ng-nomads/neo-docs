/**
 * Reads the optional `guides` block of the config: the library-level markdown pages (PLAN.md 4.g).
 *
 *   "guides": {
 *     "include": ["README.md", "CONTRIBUTING.md", "CHANGELOG.md", "docs/**\/*.md"],
 *     "exclude": ["**\/CLAUDE.md"],
 *     "order": ["README.md", "CONTRIBUTING.md", "docs/migrations"],
 *     "enabled": true
 *   }
 *
 * - include: globs relative to library.root. The config list replaces the default list.
 * - exclude: globs relative to library.root. They are added to the default excludes
 *   (node_modules, dist). Files that are component docs are always left out.
 * - order: files or folders (relative to library.root) that come first, in this order.
 * - enabled: false turns the guides off (no menu, no route, no data file).
 * A path that starts with `{config}/` is relative to the folder of the config file: for docs that a
 * team keeps next to its config, not in the library.
 * All keys are optional. A wrong value stops with one clear line that names the option.
 */
const { BUILT_IN_EXCLUDE } = require('../select/skip-folders.cjs');

const KNOWN = ['include', 'exclude', 'order', 'enabled'];

const DEFAULT_INCLUDE = ['README.md', 'CONTRIBUTING.md', 'CHANGELOG.md', 'docs/**/*.md'];
const DEFAULT_EXCLUDE = [...BUILT_IN_EXCLUDE, 'dist/**'];

function fail(message) {
  throw new Error(`Config error: ${message}`);
}

/** True for a relative path inside its folder: no leading "/", no "..", no "\". `{config}/` may start it. */
function isInsideLibrary(pattern) {
  const rest = pattern.replace(/^\{config\}\//, '');
  return !rest.startsWith('/') && !rest.includes('\\') && !rest.includes('{') && !rest.split('/').includes('..');
}

/**
 * A list of path patterns, or null when the key is not set.
 * @param {unknown} value
 * @param {string} key
 * @param {string} example
 * @returns {string[] | null}
 */
function readPatterns(value, key, example) {
  if (value === undefined) return null;
  const isTextList = Array.isArray(value) && value.every((pattern) => typeof pattern === 'string' && pattern.trim());
  if (!isTextList) fail(`guides.${key} must be a list of paths relative to library.root, for example ${example}.`);
  const outside = value.find((pattern) => !isInsideLibrary(pattern.trim()));
  if (outside) fail(`guides.${key}: "${outside}" must be a path inside library.root, with "/" between folders.`);
  if (new Set(value).size !== value.length) fail(`guides.${key} names the same path twice.`);
  return value.map((pattern) => pattern.trim().replace(/^\.\//, ''));
}

function readEnabled(value) {
  if (value === undefined) return true;
  if (typeof value !== 'boolean') fail('guides.enabled must be true or false.');
  return value;
}

/**
 * @param {unknown} raw the `guides` value of the config
 * @returns {{ enabled: boolean, include: string[], exclude: string[], order: string[], userInclude: string[], userExclude: string[] }}
 *   `userInclude`, `userExclude`: the patterns of the config only. A check reports the ones that do
 *   nothing; a default pattern (a library with no CHANGELOG.md) is never reported.
 */
function readGuidesConfig(raw) {
  if (raw === undefined) raw = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail('guides must be an object, for example { "include": ["docs/**/*.md"] }.');
  Object.keys(raw).filter((key) => !key.startsWith('$')).forEach((key) => {
    if (!KNOWN.includes(key)) fail(`guides.${key} is not a known option. Known options: ${KNOWN.join(', ')}.`);
  });
  const userInclude = readPatterns(raw.include, 'include', '["docs/**/*.md"]') || [];
  const include = userInclude.length ? userInclude : DEFAULT_INCLUDE;
  const userExclude = readPatterns(raw.exclude, 'exclude', '["**/CLAUDE.md"]') || [];
  const order = (readPatterns(raw.order, 'order', '["README.md", "docs/migrations"]') || []).map((entry) => entry.replace(/\/$/, ''));
  const exclude = [...DEFAULT_EXCLUDE, ...userExclude.filter((pattern) => !DEFAULT_EXCLUDE.includes(pattern))];
  return { enabled: readEnabled(raw.enabled), include, exclude, order, userInclude, userExclude };
}

/** The default guides of one library of a site with more than one (docs/MULTI-LIBRARY.md 3.3), relative to its root. */
const LIBRARY_INCLUDE = ['README.md', 'CHANGELOG.md', 'docs/**/*.md'];

/**
 * Adds the markdown files at the root of each secondary entry point folder (`icons/icons.adr.md`):
 * they belong to no component. Not user patterns: a folder with no markdown file is not reported.
 * @param rules    the read guides config
 * @param folders  the secondary entry point folders, relative to the guides root ("/" between folders)
 */
function addEntryPointGuides(rules, folders) {
  const extra = folders.map((folder) => (folder ? `${folder}/*.md` : '*.md')).filter((pattern) => !rules.include.includes(pattern));
  return { ...rules, include: [...rules.include, ...extra] };
}

/** The guides rules of one library of a multi-library site: its own `guides` block, else the library defaults. */
function readLibraryGuidesConfig(raw) {
  const rules = readGuidesConfig(raw);
  return rules.userInclude.length ? rules : { ...rules, include: LIBRARY_INCLUDE };
}

module.exports = { readGuidesConfig, readLibraryGuidesConfig, addEntryPointGuides, DEFAULT_INCLUDE, DEFAULT_EXCLUDE };
