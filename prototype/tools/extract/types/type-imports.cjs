/*
 * Finds the named types inside a type and the module each one is imported from.
 * A library type is importable only when an entry point exports it; the import path is that entry
 * point (`@ng-nomads/ui-core/icons`), also for a type of another documented library. An external type uses the module
 * the library itself imports it from (for example `@angular/cdk/stepper`), never the library.
 */
const { resolveAlias } = require('../program/read-public-api.cjs');

function addSymbol(tools, symbol, found) {
  const { typescript, checker, isLibraryFile, publicApi, externalModules } = tools;
  const target = resolveAlias(typescript, checker, symbol);
  const declaration = (target.declarations || [])[0];
  if (!declaration) return;
  const fileName = declaration.getSourceFile().fileName;
  if (/node_modules\/typescript\/lib\//.test(fileName)) return;
  const name = target.name;
  if (isLibraryFile(fileName)) {
    const exported = publicApi.exportOf(target);
    if (exported) found.imports.set(exported.name, exported.importFrom);
    else found.unresolved.add(name);
    return;
  }
  if (externalModules.has(name)) found.imports.set(name, externalModules.get(name));
  else found.unresolved.add(name);
}

function readEnumSymbol(tools, type) {
  const { typescript, checker } = tools;
  const member = type.symbol && type.symbol.valueDeclaration;
  if (member && typescript.isEnumMember(member)) return checker.getSymbolAtLocation(member.parent.name);
  return type.symbol;
}

function collectSignatures(tools, type, found, seen) {
  const { checker } = tools;
  for (const signature of type.getCallSignatures()) {
    signature.getParameters().forEach((parameter) => collect(tools, checker.getTypeOfSymbol(parameter), found, seen));
    collect(tools, signature.getReturnType(), found, seen);
  }
}

function collectObject(tools, type, found, seen) {
  const { typescript, checker } = tools;
  if (type.objectFlags & typescript.ObjectFlags.Reference) {
    checker.getTypeArguments(type).forEach((argument) => collect(tools, argument, found, seen));
  }
  const symbol = type.symbol;
  if (symbol && !symbol.name.startsWith('__')) {
    addSymbol(tools, symbol, found);
    return;
  }
  // An anonymous type is printed in full, so the types inside it need imports too.
  checker.getPropertiesOfType(type).forEach((property) => collect(tools, checker.getTypeOfSymbol(property), found, seen));
  collectSignatures(tools, type, found, seen);
}

function collectUnion(tools, type, found, seen) {
  // `origin` (not public API) keeps the aliases the printer shows, as in `FloatLabelType | undefined`.
  const members = type.origin && type.origin.isUnion() ? type.origin.types : type.types;
  members.forEach((member) => collect(tools, member, found, seen));
}

function collect(tools, type, found, seen) {
  const flags = tools.typescript.TypeFlags;
  if (!type || seen.has(type)) return;
  seen.add(type);
  if (type.aliasSymbol) {
    addSymbol(tools, type.aliasSymbol, found);
    (type.aliasTypeArguments || []).forEach((argument) => collect(tools, argument, found, seen));
    return;
  }
  if (type.flags & flags.TypeParameter) found.typeParameters.add(type.symbol.name);
  else if (type.flags & flags.EnumLiteral) addSymbol(tools, readEnumSymbol(tools, type), found);
  else if (type.isUnionOrIntersection()) collectUnion(tools, type, found, seen);
  else if (type.flags & flags.Object) collectObject(tools, type, found, seen);
}

/** `{ imports, unresolved, typeParameters }` for the printed text of `type`. */
function readImports(tools, type) {
  const found = { imports: new Map(), unresolved: new Set(), typeParameters: new Set() };
  collect(tools, type, found, new Set());
  return {
    imports: [...found.imports].map(([name, module]) => ({ name, module })),
    unresolved: [...found.unresolved],
    typeParameters: [...found.typeParameters],
  };
}

function createImportReader(context, publicApi, externalModules, packageName) {
  const tools = { ...context, publicApi, externalModules, packageName };
  return { readImports: (type) => readImports(tools, type) };
}

module.exports = { createImportReader };
