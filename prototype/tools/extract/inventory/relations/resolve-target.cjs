/*
 * Turns a name in the source into the id of a graph node, with the type checker:
 *   - a library declaration in the inventory gives its entity id (`service:field-history`);
 *   - a declaration of another documented library gives its site id (`ui-core/component:acme-button`,
 *     docs/MULTI-LIBRARY.md 5.4), with `foreign` (its found declaration) for the template step;
 *   - a package declaration gives an external node `external:<module>#<Name>`; the module is the
 *     import path the library uses (`@angular/material/button`), else the package folder;
 *   - a library component that the config rules exclude gives an external node with `isExcluded`;
 *   - a local helper (not in the inventory) or a TypeScript lib type gives null.
 * Also keeps the edge list: one edge per from + to + type + via, in a stable order.
 */
const { resolveAlias } = require('../../program/read-public-api.cjs');

const PACKAGE_FOLDER = /node_modules\/((?:@[^/]+\/)?[^/]+)\//;
const TYPESCRIPT_LIB = /node_modules\/typescript\/lib\//;

/** Kinds that are only types. A name that is both a type and a value (`const X` + `type X`) picks by position. */
const TYPE_KINDS = new Set(['interface', 'type']);

const isInPackage = (moduleName, root) => !!moduleName && !!root && (moduleName === root || moduleName.startsWith(`${root}/`));

/** `@types/luxon` -> `luxon`, `@types/scope__name` -> `@scope/name`: the package the code imports. */
function typesPackageOwner(folder) {
  if (!folder.startsWith('@types/')) return folder;
  const name = folder.slice('@types/'.length);
  return name.includes('__') ? `@${name.replace('__', '/')}` : name;
}

/**
 * The module to name for an external declaration: the import path the library uses for this name,
 * else `moduleHint` (the module of the NgModule that exports it), else the package folder.
 */
function moduleOf(tools, name, fileName, moduleHint) {
  const match = fileName.match(PACKAGE_FOLDER);
  const root = match ? typesPackageOwner(match[1]) : null;
  const imported = tools.externalModules.get(name);
  if (isInPackage(imported, root)) return imported;
  return isInPackage(moduleHint, root) ? moduleHint : root;
}

/** The own declaration to name: a type in a type position, else a value. */
function pickOwn(byNode, declarations, isTypePosition, kindOf = (found) => found.kind) {
  const owns = declarations.map((declaration) => byNode.get(declaration)).filter(Boolean);
  return owns.find((found) => TYPE_KINDS.has(kindOf(found)) === isTypePosition) || owns[0];
}

/** The external nodes by id, each one once. */
function createExternalList() {
  const externals = new Map();
  return {
    add(name, moduleName, extra = {}) {
      const id = `external:${moduleName}#${name}`;
      if (!externals.has(id)) externals.set(id, { id, name, package: moduleName, ...extra });
      return id;
    },
    list: () => [...externals.values()].sort((first, second) => first.id.localeCompare(second.id)),
  };
}

/**
 * @param tools     { typescript, checker, isLibraryFile, packageName, externalModules, foreignByNode }
 * @param byNode    Map of declaration node -> found declaration (with `id`)
 * @param excluded  Map of declaration node -> found declaration that the config rules exclude
 */
function createTargetResolver(tools, byNode, excluded) {
  const externals = createExternalList();
  const externalOfSymbol = new Map();

  /** One external node per package symbol: the first module found names it (a class that two NgModules export is one node). */
  function makeExternal(target, declarations, moduleHint) {
    const fileName = declarations.length ? declarations[0].getSourceFile().fileName : '';
    if (!fileName || tools.isLibraryFile(fileName) || TYPESCRIPT_LIB.test(fileName)) return null;
    const moduleName = moduleOf(tools, target.name, fileName, moduleHint);
    return moduleName ? { id: externals.add(target.name, moduleName), isLibrary: false, moduleName } : null;
  }

  /** `{ id, isLibrary, moduleName? }` of a symbol, or null. */
  function targetOfSymbol(symbol, moduleHint, isTypePosition = false) {
    if (!symbol) return null;
    const target = resolveAlias(tools.typescript, tools.checker, symbol);
    const declarations = target.declarations || [];
    const own = pickOwn(byNode, declarations, isTypePosition);
    if (own) return { id: own.id, isLibrary: true };
    const foreign = pickOwn(tools.foreignByNode, declarations, isTypePosition, (other) => other.found.kind);
    if (foreign) return { id: foreign.siteId, isLibrary: true, foreign };
    const dropped = declarations.map((declaration) => excluded.get(declaration)).find(Boolean);
    if (dropped) return { id: externals.add(dropped.name, tools.packageName, { isExcluded: true }), isLibrary: false };
    if (!externalOfSymbol.has(target)) externalOfSymbol.set(target, makeExternal(target, declarations, moduleHint));
    return externalOfSymbol.get(target);
  }

  return {
    targetOfSymbol,
    /** The target of an identifier or a qualified name in the source (in a value position). */
    targetOf: (node) => targetOfSymbol(node ? tools.checker.getSymbolAtLocation(node) : null),
    /** The target of a name in a type position. */
    typeTargetOf: (node) => targetOfSymbol(tools.checker.getSymbolAtLocation(node), undefined, true),
    listExternals: externals.list,
  };
}

/** The edges `{ from, to, type, via? }`, each one once. */
function createEdgeList() {
  const edges = new Map();
  return {
    add(from, to, type, via) {
      if (!from || !to || from === to) return;
      const key = `${from} ${type} ${to} ${via || ''}`;
      if (!edges.has(key)) edges.set(key, via ? { from, to, type, via } : { from, to, type });
    },
    list: () => [...edges.entries()].sort(([first], [second]) => (first < second ? -1 : first > second ? 1 : 0)).map(([, edge]) => edge),
  };
}

module.exports = { createTargetResolver, createEdgeList };
