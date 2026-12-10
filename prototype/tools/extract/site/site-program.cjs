/*
 * The one TypeScript program of a site with more than one library (docs/MULTI-LIBRARY.md 6, 9.2):
 * every scan folder and entry file of every library, with a source path for every entry point
 * (workspace/source-paths.cjs). Also the facts that need the whole program:
 *   - dependsOn: the libraries a library imports (bare imports of an entry point import path), added
 *     to the ones its package.json names; Nx libraries often name none;
 *   - the extract order: a library after the libraries it uses (A to Z order of the plan on a cycle).
 */
const { loadProgram } = require('../program/load-program.cjs');
const { readPublicApi } = require('../program/read-public-api.cjs');
const { extractTimer: timer } = require('../../profile/phase-timer.cjs');

/** The program context and the public API of every entry point of every library. */
function openSiteProgram(plan, { repoRoot, programLoader, raw }) {
  const setup = { workspaceRoot: plan.workspaceRoot, readWorkspacePaths: true, tsconfigFile: raw.workspace && raw.workspace.tsconfig ? require('path').resolve(plan.workspaceRoot, raw.workspace.tsconfig) : null };
  const context = timer.measure('program load', () => loadProgram(repoRoot, plan.libraries, programLoader, setup));
  const gaps = [];
  const publicApi = timer.measure('public API', () => readPublicApi(context, gaps));
  return { context, publicApi, gaps };
}

/** The import path of an entry point that a module specifier names (`@ng-nomads/ui-core/icons` -> that entry point). */
function libraryOfSpecifier(entryPoints, specifier) {
  const found = entryPoints.find((entryPoint) => specifier === entryPoint.importPath || specifier.startsWith(`${entryPoint.importPath}/`));
  return found ? found.library : null;
}

/** Adds to `library.dependsOn` the slugs of the libraries its files import. */
function addImportedLibraries(context) {
  const { typescript } = context;
  const entryPoints = [...context.entryPoints].sort((first, second) => second.importPath.length - first.importPath.length);
  const found = new Map(context.libraries.map((library) => [library, new Set(library.dependsOn)]));
  context.rootFiles.forEach((sourceFile) => {
    const owner = context.scanOwnerOf(sourceFile.fileName);
    if (!owner) return;
    sourceFile.statements.forEach((statement) => {
      const isModuleStatement = typescript.isImportDeclaration(statement) || typescript.isExportDeclaration(statement);
      const specifier = isModuleStatement && statement.moduleSpecifier && statement.moduleSpecifier.text;
      const target = specifier && !specifier.startsWith('.') ? libraryOfSpecifier(entryPoints, specifier) : null;
      if (target && target !== owner) found.get(owner).add(target.slug);
    });
  });
  const order = context.libraries.map((library) => library.slug);
  context.libraries.forEach((library) => { library.dependsOn = [...found.get(library)].sort((first, second) => order.indexOf(first) - order.indexOf(second)); });
}

/** The libraries in extract order: each after the libraries in its dependsOn (plan order otherwise). */
function extractOrder(libraries) {
  const bySlug = new Map(libraries.map((library) => [library.slug, library]));
  const done = new Set();
  const ordered = [];
  const visit = (library, path) => {
    if (done.has(library.slug) || path.has(library.slug)) return;
    path.add(library.slug);
    library.dependsOn.map((slug) => bySlug.get(slug)).filter(Boolean).forEach((used) => visit(used, path));
    done.add(library.slug);
    ordered.push(library);
  };
  libraries.forEach((library) => visit(library, new Set()));
  return ordered;
}

/** The libraries that use `slug`, directly or not. */
function dependentsOf(libraries, slug) {
  const found = new Set();
  let added = true;
  while (added) {
    added = false;
    libraries.filter((library) => !found.has(library.slug) && library.dependsOn.some((used) => used === slug || found.has(used))).forEach((library) => {
      found.add(library.slug);
      added = true;
    });
  }
  return found;
}

module.exports = { openSiteProgram, addImportedLibraries, extractOrder, dependentsOf };
