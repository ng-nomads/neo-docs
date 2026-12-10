/*
 * The compiler options of the one extract program (docs/MULTI-LIBRARY.md 2.4).
 *   - Every entry point import path maps to its entry file: source always wins over `dist/` and over
 *     a workspace link in node_modules. neo-docs never reads `dist/`.
 *   - With `readWorkspacePaths` (detected libraries), the other `paths` of the workspace tsconfig
 *     (`tsconfig.base.json`, else `tsconfig.json`, read with TypeScript's own parser so `extends`
 *     works) are kept. The one-library config form keeps today's options and adds only the entry points.
 *   - When TypeScript and Angular come from another folder (a test fixture), `*` maps to its node_modules.
 */
const fs = require('fs');
const path = require('path');

/** The fixed options of the extract. `strict` is on, so `input<string>()` reads as `string | undefined`. */
function baseOptions(typescript, baseUrl) {
  return {
    target: typescript.ScriptTarget.ES2022,
    module: typescript.ModuleKind.ES2020,
    moduleResolution: typescript.ModuleResolutionKind.Bundler,
    baseUrl,
    experimentalDecorators: true,
    useDefineForClassFields: false,
    skipLibCheck: true,
    strict: true,
    noEmit: true,
    types: [],
  };
}

/** The workspace tsconfig file: the given one, else tsconfig.base.json (Nx), else tsconfig.json; null when none. */
function workspaceTsconfig(workspaceRoot, tsconfigFile) {
  const candidates = tsconfigFile ? [tsconfigFile] : ['tsconfig.base.json', 'tsconfig.json'].map((name) => path.join(workspaceRoot, name));
  return candidates.find((file) => fs.existsSync(file)) || null;
}

/** The `paths` of the workspace tsconfig, with absolute targets. */
function readWorkspacePathMap(typescript, file) {
  const read = typescript.readConfigFile(file, typescript.sys.readFile);
  if (read.error) return {};
  const parsed = typescript.parseJsonConfigFileContent(read.config, typescript.sys, path.dirname(file));
  const base = parsed.options.baseUrl || parsed.options.pathsBasePath || path.dirname(file);
  return Object.fromEntries(Object.entries(parsed.options.paths || {}).map(([key, targets]) => [key, targets.map((target) => path.resolve(base, target))]));
}

/**
 * @param typescript the TypeScript of the library repo
 * @param setup.workspaceRoot   the base of module paths
 * @param setup.modulesRoot     the folder whose node_modules gives TypeScript and Angular
 * @param setup.entryPoints     every entry point of every library ({ importPath, entryFile })
 * @param setup.readWorkspacePaths  true: keep the other paths of the workspace tsconfig
 * @param setup.tsconfigFile    the workspace tsconfig (config `workspace.tsconfig`), optional
 * @param setup.isModulesPath   true: `*` maps to the node_modules of modulesRoot (sources outside it)
 */
function programOptions(typescript, setup) {
  const { workspaceRoot, modulesRoot = workspaceRoot, entryPoints = [], readWorkspacePaths = false, tsconfigFile = null, isModulesPath = false } = setup;
  const options = baseOptions(typescript, workspaceRoot);
  const tsconfig = readWorkspacePaths ? workspaceTsconfig(workspaceRoot, tsconfigFile) : null;
  const paths = { ...(tsconfig ? readWorkspacePathMap(typescript, tsconfig) : {}) };
  entryPoints.forEach((entryPoint) => { paths[entryPoint.importPath] = [entryPoint.entryFile]; });
  if (isModulesPath) paths['*'] = [path.join(modulesRoot, 'node_modules/*')];
  if (Object.keys(paths).length) options.paths = paths;
  return options;
}

module.exports = { programOptions, baseOptions };
