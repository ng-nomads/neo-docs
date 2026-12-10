/*
 * `relations.exclude` (config/relations-config.cjs): drops external nodes, and every edge to or from
 * them, from the inventory. A pattern is `<package glob>` or `<package glob>#<name glob>`.
 * It only looks at package items: a declaration of the library, also one that the components rules
 * left out (`isExcluded`), is never hidden. The glob is the one of `libraries.include`.
 */
const { matchesPackage } = require('../../../config/match-package.cjs');

/** A function that tells if an external node `{ package, name }` matches one pattern. */
function createPatternMatcher(pattern) {
  const at = pattern.indexOf('#');
  const packagePattern = at < 0 ? pattern : pattern.slice(0, at);
  const namePattern = at < 0 ? null : pattern.slice(at + 1);
  return (external) => matchesPackage(packagePattern, external.package) && (namePattern === null || matchesPackage(namePattern, external.name));
}

/**
 * @param {string[]} patterns
 * @returns {(external: { package: string, name: string }) => boolean}
 */
function createExternalMatcher(patterns) {
  const matchers = patterns.map(createPatternMatcher);
  return (external) => matchers.some((matches) => matches(external));
}

/**
 * @param edges      `{ from, to, type, via? }`
 * @param externals  `{ id, name, package, isExcluded? }`
 * @param patterns   `relations.exclude`
 * @param ownPackage the package name of the library
 * @returns {{ edges, externals, hidden: { count: number, patterns: string[] } | null }} `hidden` is null when there is no pattern
 */
function hideExternals(edges, externals, patterns, ownPackage) {
  if (!patterns.length) return { edges, externals, hidden: null };
  const matches = createExternalMatcher(patterns);
  const isHidden = (external) => !external.isExcluded && external.package !== ownPackage && matches(external);
  const hiddenIds = new Set(externals.filter(isHidden).map((external) => external.id));
  return {
    edges: edges.filter((edge) => !hiddenIds.has(edge.from) && !hiddenIds.has(edge.to)),
    externals: externals.filter((external) => !hiddenIds.has(external.id)),
    hidden: { count: hiddenIds.size, patterns: [...patterns] },
  };
}

module.exports = { hideExternals, createExternalMatcher };
