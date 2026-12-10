/*
 * What a package class brings into a template, read from the Angular metadata that a compiled
 * package keeps in its .d.ts files (no package code runs):
 *   static ɵcmp / ɵdir: ɵɵComponentDeclaration<T, "selector", ...>  -> one selector;
 *   static ɵpipe:       ɵɵPipeDeclaration<T, "name", ...>            -> one pipe name;
 *   static ɵmod:        ɵɵNgModuleDeclaration<T, decl, imports, exports> -> every export, deep.
 * So `imports: [MatButtonModule]` gives the selectors of MatButton, MatIconButton, and so on.
 */
const { resolveAlias } = require('../../program/read-public-api.cjs');

const SELECTOR_ARGUMENT = 1;
const MODULE_EXPORTS_ARGUMENT = 3;

/** The type node of a static member, for example `ɵcmp`, or null. */
function staticTypeNode(typescript, symbol, key) {
  const member = symbol.exports && symbol.exports.get(key);
  const declaration = member && (member.declarations || [])[0];
  const type = declaration && declaration.type;
  return type && typescript.isTypeReferenceNode(type) ? type : null;
}

function stringArgument(typescript, typeNode, index) {
  const argument = (typeNode.typeArguments || [])[index];
  const isString = argument && typescript.isLiteralTypeNode(argument) && typescript.isStringLiteral(argument.literal);
  return isString ? argument.literal.text.trim() : null;
}

/** The classes that `ɵmod` exports: `[typeof i1.MatIcon, typeof i2.MatCommonModule]`. */
function moduleExports({ typescript, checker }, typeNode) {
  const exported = (typeNode.typeArguments || [])[MODULE_EXPORTS_ARGUMENT];
  if (!exported || !typescript.isTupleTypeNode(exported)) return [];
  return exported.elements.filter((element) => typescript.isTypeQueryNode(element))
    .map((element) => checker.getSymbolAtLocation(element.exprName)).filter(Boolean);
}

/** A directive or component selector, or a pipe name; null for any other class. */
function readOwnDeclarable(typescript, symbol) {
  const directive = staticTypeNode(typescript, symbol, 'ɵcmp') || staticTypeNode(typescript, symbol, 'ɵdir');
  const selector = directive && stringArgument(typescript, directive, SELECTOR_ARGUMENT);
  if (selector) return { symbol, selector };
  const pipe = staticTypeNode(typescript, symbol, 'ɵpipe');
  const pipeName = pipe && stringArgument(typescript, pipe, SELECTOR_ARGUMENT);
  return pipeName ? { symbol, pipeName } : null;
}

/**
 * @param tools { typescript, checker }
 * @returns { declarablesOf(symbol) }: `[{ symbol, selector } | { symbol, pipeName }]`
 */
function createExternalScope(tools) {
  const { typescript, checker } = tools;
  const cache = new Map();

  function readDeclarables(symbol) {
    const own = readOwnDeclarable(typescript, symbol);
    if (own) return [own];
    const moduleType = staticTypeNode(typescript, symbol, 'ɵmod');
    return moduleType ? moduleExports(tools, moduleType).flatMap((exported) => declarablesOf(exported)) : [];
  }

  function declarablesOf(symbolOrAlias) {
    const symbol = resolveAlias(typescript, checker, symbolOrAlias);
    if (cache.has(symbol)) return cache.get(symbol);
    cache.set(symbol, []); // a module cycle ends here
    const found = readDeclarables(symbol);
    cache.set(symbol, found);
    return found;
  }

  return { declarablesOf };
}

module.exports = { createExternalScope };
