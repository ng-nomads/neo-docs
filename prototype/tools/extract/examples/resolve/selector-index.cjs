/*
 * The selector index: every library component and directive selector (element, attribute and
 * complex selectors), every library pipe name, and the Angular built-ins. Matching uses Angular's own
 * `SelectorMatcher`, so `ng-template[acmeOverlayRow]` or `[ngFor][ngForOf]` match exactly as in a build.
 *
 * A target is { source: 'library' | 'built-in', name, from, isPublic, kind, entryId? }.
 */
const { BUILT_IN_DIRECTIVES, BUILT_IN_PIPES } = require('./built-in-table.cjs');

function libraryTarget(entry, packageName) {
  return {
    source: 'library',
    name: entry.exportName || entry.className,
    className: entry.className,
    from: entry.importFrom || packageName,
    isPublic: !!entry.isPublic,
    kind: entry.kind,
    entryId: entry.id || null,
  };
}

/**
 * @param compiler     the loaded @angular/compiler
 * @param entries      library entries (components and directives, with `selector`), then the public
 *                     entries of the libraries it depends on (their own `importFrom`)
 * @param pipes        library pipes `{ className, exportName, isPublic, pipeName }`
 * @param packageName  the import path of the library public API
 */
function buildSelectorIndex(compiler, { entries, pipes = [], packageName }) {
  const matcher = new compiler.SelectorMatcher();
  const problems = [];
  for (const entry of entries.filter((item) => item.selector)) {
    try {
      matcher.addSelectables(compiler.CssSelector.parse(entry.selector), libraryTarget(entry, packageName));
    } catch (error) {
      problems.push(`${entry.className}: selector "${entry.selector}" cannot be parsed (${error.message})`);
    }
  }
  BUILT_IN_DIRECTIVES.forEach((item) => matcher.addSelectables(compiler.CssSelector.parse(item.selector), { source: 'built-in', kind: 'directive', isPublic: true, ...item }));

  const pipesByName = new Map();
  pipes.forEach((pipe) => pipesByName.set(pipe.pipeName, { ...libraryTarget({ ...pipe, kind: 'pipe' }, packageName) }));
  BUILT_IN_PIPES.forEach((pipe) => { if (!pipesByName.has(pipe.pipeName)) pipesByName.set(pipe.pipeName, { source: 'built-in', kind: 'pipe', isPublic: true, name: pipe.name, from: pipe.from }); });

  /** Every target whose selector matches a template element or `<ng-template>` / structural template. */
  function matchNode(node) {
    const found = [];
    matcher.match(compiler.createCssSelectorFromNode(node), (selector, target) => {
      if (!found.includes(target)) found.push(target);
    });
    return found;
  }
  return { matchNode, pipeNamed: (name) => pipesByName.get(name) || null, problems };
}

module.exports = { buildSelectorIndex };
