/*
 * Opens the libraries as ONE TypeScript program (docs/MULTI-LIBRARY.md 6, 9.2). Types then come from
 * the checker, not from text. The root files are the files of every scan folder (the source folder of
 * each library and the folder of each secondary entry file), then every entry file.
 * Specs and stories are not roots. node_modules and dot folders are never read (select/skip-folders.cjs).
 */
const path = require('path');
const { listFiles } = require('../select/skip-folders.cjs');
const { sharedSourceCache } = require('../session/source-cache.cjs');
const { programOptions } = require('../workspace/source-paths.cjs');
const { createFileOwner } = require('../workspace/file-owner.cjs');
const { resolveProjectFile } = require('../../install/load-module.cjs');

const isSourceFile = (filePath) => filePath.endsWith('.ts') && !/\.(spec|stories)\.ts$/.test(filePath);
const isInside = (file, folder) => file.startsWith(folder + path.sep);

/** The folders whose files a library owns for the scan: its source folder and each secondary entry file folder. */
function scanFoldersOf(library) {
  const secondary = library.entryPoints.filter((entryPoint) => entryPoint.subPath).map((entryPoint) => path.dirname(entryPoint.entryFile));
  return [library.sourceDir, ...secondary.filter((folder) => !isInside(folder, library.sourceDir))];
}

/** One layout for the old call form (a source folder and one entry file, test fixtures). */
function legacyLayout(libraryDir, importPath = 'library', entryFile = path.join(libraryDir, 'public-api.ts')) {
  return { slug: 'library', name: importPath, sourceDir: libraryDir, rootDir: libraryDir, entryPoints: [{ importPath, subPath: '', folder: libraryDir, entryFile }] };
}

/** Root names in a stable order: scanned files first (today's order), then entry files not yet in the list. */
function rootNamesOf(libraries) {
  const seen = new Set();
  const names = [];
  const add = (file) => { if (!seen.has(file)) { seen.add(file); names.push(file); } };
  libraries.forEach((library) => scanFoldersOf(library).forEach((folder) => listFiles(folder).filter(isSourceFile).forEach(add)));
  libraries.forEach((library) => library.entryPoints.forEach((entryPoint) => add(entryPoint.entryFile)));
  return names;
}

/**
 * Makes the program with the compiler of the library repo (read-only use).
 * @param repoRoot   the folder whose node_modules gives TypeScript and Angular
 * @param libraries  library layouts (config/library-plan.cjs), or a source folder (old form)
 * @param programLoader  keeps the program between runs (session/program-loader.cjs, the dev worker)
 * @param setup      { workspaceRoot, readWorkspacePaths, tsconfigFile } for detected libraries
 */
function loadProgram(repoRoot, libraries, programLoader = null, setup = {}) {
  const layouts = typeof libraries === 'string' ? [legacyLayout(libraries)] : libraries;
  const typescript = require(resolveProjectFile('typescript', repoRoot));
  const rootNames = rootNamesOf(layouts);
  const workspaceRoot = setup.workspaceRoot || repoRoot;
  const entryPoints = layouts.flatMap((library) => library.entryPoints.map((entryPoint) => ({ ...entryPoint, library })));
  // A folder outside the repo (a test fixture) still finds Angular in the repo node_modules.
  const isModulesPath = layouts.some((library) => path.relative(repoRoot, library.sourceDir).startsWith('..'));
  const options = programOptions(typescript, { ...setup, workspaceRoot, modulesRoot: repoRoot, entryPoints, isModulesPath });
  const program = programLoader ? programLoader.load(typescript, rootNames, options)
    : typescript.createProgram({ rootNames, options, host: sharedSourceCache(typescript).createHost(options) });
  const scanFolders = layouts.flatMap((library) => scanFoldersOf(library).map((folder) => ({ folder, library })));
  const scanOwnerOf = (fileName) => (scanFolders.find((scan) => isInside(fileName, scan.folder)) || {}).library || null;
  const fileOwner = createFileOwner(entryPoints);
  const entryFiles = new Set(entryPoints.map((entryPoint) => entryPoint.entryFile));
  return {
    typescript,
    program,
    checker: program.getTypeChecker(),
    repoRoot,
    libraries: layouts,
    entryPoints,
    fileOwner,
    /** The library whose scan folders hold the file (or whose entry file it is); null for other files. */
    scanOwnerOf: (fileName) => scanOwnerOf(fileName) || (entryFiles.has(fileName) ? fileOwner.libraryOf(fileName) : null),
    rootFiles: rootNames.map((fileName) => program.getSourceFile(fileName)).filter(Boolean),
  };
}

/**
 * The view of one library on the shared program: its own source files and its source folder.
 * Steps that read "the library" (classes, declarations, relations) use this view.
 */
function libraryView(shared, library) {
  return {
    ...shared,
    library,
    libraryDir: library.sourceDir,
    sourceFiles: shared.rootFiles.filter((sourceFile) => shared.scanOwnerOf(sourceFile.fileName) === library),
    /** True for a file of this library. */
    isOwnFile: (fileName) => shared.scanOwnerOf(fileName) === library,
    /** True for a file of any documented library. */
    isLibraryFile: (fileName) => !!shared.scanOwnerOf(fileName),
  };
}

/** Name -> module for every bare import in the library, for example `TemplateRef` -> `@angular/core`. */
function readExternalModules(context) {
  const { typescript } = context;
  const modules = new Map();
  for (const sourceFile of context.sourceFiles) {
    sourceFile.forEachChild((node) => {
      if (!typescript.isImportDeclaration(node)) return;
      const specifier = node.moduleSpecifier.text;
      const bindings = node.importClause && node.importClause.namedBindings;
      if (specifier.startsWith('.') || !bindings || !typescript.isNamedImports(bindings)) return;
      bindings.elements.forEach((element) => {
        const name = (element.propertyName || element.name).text;
        if (!modules.has(name)) modules.set(name, specifier);
      });
    });
  }
  return modules;
}

module.exports = { loadProgram, libraryView, legacyLayout, readExternalModules, scanFoldersOf };
