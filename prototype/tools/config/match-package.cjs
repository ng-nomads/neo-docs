/*
 * `libraries.include`, `exclude` and `order` (docs/MULTI-LIBRARY.md 3.1): each pattern matches a
 * package name; `*` is a wildcard (it also crosses "/", so `@ng-nomads/*` matches `@ng-nomads/ui-core`).
 * Exclude wins over include. A pattern that matches no detected library is a warning, so a typo
 * is not silent.
 */

const patternExpression = (pattern) => new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);

/** True when the package name matches the pattern. */
const matchesPackage = (pattern, name) => patternExpression(pattern).test(name);

/**
 * @param libraries the detected libraries (each with `name`), in detection order
 * @param rules     { include?: string[], exclude?: string[], order?: string[] }
 * @returns {{ kept: object[], warnings: string[] }} the libraries in their final order, and the patterns that match nothing
 */
function selectLibraries(libraries, rules = {}) {
  const include = rules.include || ['*'];
  const exclude = rules.exclude || [];
  const order = rules.order || [];
  const names = libraries.map((library) => library.name);
  const warnings = [];
  [['include', rules.include || []], ['exclude', exclude], ['order', order]].forEach(([key, patterns]) => {
    patterns.filter((pattern) => !names.some((name) => matchesPackage(pattern, name)))
      .forEach((pattern) => warnings.push(`libraries.${key}: the pattern "${pattern}" matches no library`));
  });
  const kept = libraries.filter((library) => include.some((pattern) => matchesPackage(pattern, library.name))
    && !exclude.some((pattern) => matchesPackage(pattern, library.name)));
  const rankOf = (library) => {
    const rank = order.findIndex((pattern) => matchesPackage(pattern, library.name));
    return rank < 0 ? order.length : rank;
  };
  const sorted = kept.map((library, index) => ({ library, index })).sort((first, second) => rankOf(first.library) - rankOf(second.library) || first.index - second.index);
  return { kept: sorted.map((entry) => entry.library), warnings };
}

module.exports = { selectLibraries, matchesPackage };
