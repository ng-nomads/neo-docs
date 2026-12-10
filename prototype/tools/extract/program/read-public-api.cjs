/*
 * The public API: what the entry files of every entry point export, read with the checker.
 * Renamed exports (`export { A as B }`) and re-export chains resolve to the real declaration.
 * When more than one entry point exports a declaration (docs/MULTI-LIBRARY.md 5.3), `importFrom` is
 * the entry point that owns its file (workspace/file-owner.cjs) when that one exports it, else the
 * primary entry point of the owner library, else the first in A to Z order. The others are
 * `alsoExportedFrom`.
 */
const fs = require('fs');

function resolveAlias(typescript, checker, symbol) {
  return symbol.flags & typescript.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
}

/** The export symbols of one entry file, or null when the file is not in the program. */
function exportsOfFile(context, entryFile) {
  const { checker, program } = context;
  const entrySource = fs.existsSync(entryFile) ? program.getSourceFile(entryFile) : undefined;
  const moduleSymbol = entrySource && checker.getSymbolAtLocation(entrySource);
  return moduleSymbol ? checker.getExportsOfModule(moduleSymbol) : null;
}

/** The export that wins for one declaration: [{ entryPoint, name }] -> { name, importFrom, alsoExportedFrom, entryPoint }. */
function chooseExport(context, declaration, found) {
  const owner = context.fileOwner.ownerOf(declaration.getSourceFile().fileName);
  const byOwner = owner && found.find((candidate) => candidate.entryPoint.importPath === owner.importPath);
  const byPrimary = owner && found.find((candidate) => candidate.entryPoint.library === owner.library && !candidate.entryPoint.subPath);
  const sorted = [...found].sort((first, second) => first.entryPoint.importPath.localeCompare(second.entryPoint.importPath));
  const chosen = byOwner || byPrimary || sorted[0];
  const others = [...new Set(sorted.map((candidate) => candidate.entryPoint.importPath))].filter((importPath) => importPath !== chosen.entryPoint.importPath);
  return { name: chosen.name, importFrom: chosen.entryPoint.importPath, alsoExportedFrom: others, entryPoint: chosen.entryPoint };
}

/**
 * The exports of every entry point: declaration -> [{ entryPoint, name }] and import path -> [{ name, declaration }].
 * An entry file that is not in the program is a gap.
 */
function collectExports(context, gaps) {
  const { typescript, checker } = context;
  const exported = new Map();
  const byEntryPoint = new Map();
  for (const entryPoint of context.entryPoints) {
    const symbols = exportsOfFile(context, entryPoint.entryFile);
    if (!symbols) {
      const isOnlyPrimary = !entryPoint.subPath && context.libraries.length === 1;
      gaps.push(isOnlyPrimary ? 'No package entry file in the program; the public API is not read' : `No entry file of ${entryPoint.importPath} in the program; its public API is not read`);
      continue;
    }
    byEntryPoint.set(entryPoint.importPath, symbols.map((symbol) => {
      const declarations = resolveAlias(typescript, checker, symbol).declarations || [];
      declarations.forEach((declaration) => exported.set(declaration, [...(exported.get(declaration) || []), { entryPoint, name: symbol.name }]));
      return { name: symbol.name, declaration: declarations[0] || null };
    }));
  }
  return { exported, byEntryPoint };
}

/**
 * @param context  the program context (program/load-program.cjs): checker, fileOwner, entryPoints
 * @param gaps     problems are added here (an entry file that is not in the program)
 * @returns {{ exportNameOf, importFromOf, exportOf, exportsOf }}
 */
function readPublicApi(context, gaps) {
  const { typescript, checker } = context;
  const { exported, byEntryPoint } = collectExports(context, gaps);
  const chosen = new Map();
  const exportOfDeclaration = (declaration) => {
    if (!exported.has(declaration)) return null;
    if (!chosen.has(declaration)) chosen.set(declaration, chooseExport(context, declaration, exported.get(declaration)));
    return chosen.get(declaration);
  };

  /** `{ name, importFrom, alsoExportedFrom, entryPoint }` of a symbol, or null when no entry point exports it. */
  function exportOf(symbol) {
    const target = resolveAlias(typescript, checker, symbol);
    for (const declaration of target.declarations || []) {
      const found = exportOfDeclaration(declaration);
      if (found) return found;
    }
    return null;
  }

  return {
    exportOf,
    exportOfDeclaration,
    /** The exported name of a declaration, or null when it is not exported. */
    exportNameOf: (symbol) => (exportOf(symbol) || {}).name || null,
    /** The import path that exports it, or null. */
    importFromOf: (symbol) => (exportOf(symbol) || {}).importFrom || null,
    /** Every name an entry point exports: [{ name, declaration }]. */
    exportsOf: (importPath) => byEntryPoint.get(importPath) || [],
  };
}

/**
 * Every name the entry points of one library export, with the import path to use: the winning entry
 * point of its declaration (chooseExport). The primary entry point comes first, so a name exported
 * twice keeps the first one.
 */
function listExports(context, publicApi, library) {
  const seen = new Set();
  const found = [];
  library.entryPoints.forEach((entryPoint) => publicApi.exportsOf(entryPoint.importPath).forEach(({ name, declaration }) => {
    if (seen.has(name)) return;
    seen.add(name);
    const winner = declaration && publicApi.exportOfDeclaration(declaration);
    found.push({ name, importFrom: winner && winner.name === name ? winner.importFrom : entryPoint.importPath });
  }));
  return found;
}

module.exports = { readPublicApi, resolveAlias, listExports };
