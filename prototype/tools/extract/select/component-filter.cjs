/*
 * Which components and directives the docs show. Config key `components` (all keys optional):
 *
 *   "components": {
 *     "include": ["**"],                    // default: everything in the library source folder
 *     "exclude": ["**\/internal/**", "TooltipDirective", "acme-debug-*"],
 *     "publicOnly": false                   // true: only classes exported from the public API file
 *   }
 *
 * A pattern with "/" or ".ts" is a glob on the file path, relative to the library source folder.
 * Any other pattern matches the class name or the selector; "*" is a wildcard there.
 * Exclude wins over include. A pattern that matches nothing is reported, so a typo is not silent.
 */
const path = require('path');
const { isInPackageFolder } = require('./skip-folders.cjs');

/** A glob as a RegExp: "**" crosses folders, "*" stays in one folder, "?" is one character. */
function globToRegExp(glob) {
  let source = '';
  for (let at = 0; at < glob.length; at += 1) {
    const char = glob[at];
    if (char === '*' && glob[at + 1] === '*') {
      const isFolder = glob[at + 2] === '/';
      source += isFolder ? '(?:.*/)?' : '.*';
      at += isFolder ? 2 : 1;
    } else if (char === '*') source += '[^/]*';
    else if (char === '?') source += '[^/]';
    else source += char.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${source}$`);
}

const isPathPattern = (pattern) => pattern.includes('/') || pattern.endsWith('.ts');

/** A matcher for one pattern; it tells if a class matches. */
function createMatcher(pattern) {
  const expression = globToRegExp(pattern);
  if (isPathPattern(pattern)) return (item) => expression.test(item.relativePath);
  const selectors = (item) => String(item.selector || '').split(',').map((part) => part.trim());
  return (item) => expression.test(item.className) || selectors(item).some((selector) => expression.test(selector));
}

function readList(value, key) {
  if (value === undefined) return null;
  if (!Array.isArray(value) || value.some((pattern) => typeof pattern !== 'string' || !pattern)) {
    throw new Error(`components.${key} must be a list of patterns, for example ["**/internal/**"].`);
  }
  return value;
}

/**
 * Reads the `components` config. A wrong value stops the run with a clear line.
 * @returns {{ include: string[], exclude: string[], publicOnly: boolean }}
 */
function readComponentRules(config = {}) {
  const raw = config.components || {};
  if (raw.publicOnly !== undefined && typeof raw.publicOnly !== 'boolean') throw new Error('components.publicOnly must be true or false.');
  return { include: readList(raw.include, 'include') || ['**'], exclude: readList(raw.exclude, 'exclude') || [], publicOnly: raw.publicOnly === true };
}

/**
 * Keeps the classes the rules allow.
 * @param classes  [{ className, file, metadata: { selector } }]
 * @param options  { rules, libraryDir, isExported(className) }
 * @returns {{ kept: object[], leftOut: number, problems: string[] }}
 */
function filterComponents(classes, { rules, libraryDir, isExported }) {
  const items = classes.map((entry) => ({
    entry,
    className: entry.className,
    selector: entry.metadata.selector,
    relativePath: path.relative(libraryDir, entry.file).split(path.sep).join('/'),
  }));
  const used = new Set();
  const matches = (patterns, item) => patterns.filter((pattern) => createMatcher(pattern)(item) && used.add(pattern));
  const kept = items.filter((item) => {
    const isIncluded = matches(rules.include, item).length > 0;
    const isExcluded = isInPackageFolder(item.relativePath) || matches(rules.exclude, item).length > 0;
    return isIncluded && !isExcluded && (!rules.publicOnly || isExported(item.className));
  });
  const problems = [...rules.include, ...rules.exclude]
    .filter((pattern) => pattern !== '**' && !used.has(pattern))
    .map((pattern) => `components: the pattern "${pattern}" matches no component or directive`);
  return { kept: kept.map((item) => item.entry), leftOut: items.length - kept.length, problems };
}

module.exports = { readComponentRules, filterComponents, globToRegExp };
