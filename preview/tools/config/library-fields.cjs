/** The library fields and the preview tsconfig paths of the neo-docs config (read-config.cjs uses them). */
const path = require('path');
const { readLibraryPlan } = require('../../../prototype/tools/config/library-plan.cjs');
const { libraryArguments } = require('../../../prototype/tools/config/library-filter.cjs');

/**
 * The preview tsconfig paths: the config `library.tsconfigPaths` (an optional override, it wins), then
 * a source path for each entry point it does not name (docs/MULTI-LIBRARY.md 2.4, phase 0 step 5).
 */
function previewPaths(raw, libraryRoot, plan) {
  const override = Object.fromEntries(Object.entries((raw.library && raw.library.tsconfigPaths) || {}).map(([key, list]) => [key, list.map((item) => path.join(libraryRoot, item))]));
  const generated = plan.libraries.flatMap((library) => library.entryPoints).filter((entryPoint) => !override[entryPoint.importPath]);
  return { ...override, ...Object.fromEntries(generated.map((entryPoint) => [entryPoint.importPath, [entryPoint.entryFile]])) };
}

/**
 * The library fields of the config. Form A (`library`): today's values. Forms B and C (no `library`):
 * the workspace root and the first library of the plan (the default library), so the preview, the
 * quality step and the shell of today work on it until they read site.json (MULTI-LIBRARY.md 10).
 */
function libraryFields(raw, file) {
  let plan = null;
  const only = libraryArguments(process.argv);
  const planOf = () => plan || (plan = readLibraryPlan(raw, { configFile: file, only }));
  if (raw.library) {
    const libraryRoot = path.resolve(path.dirname(file), raw.library.root);
    return { libraryRoot, importName: raw.library.importName, sourceDir: path.join(libraryRoot, raw.library.sourceDir), entryFile: path.join(libraryRoot, raw.library.entry), planOf, only };
  }
  const [first] = planOf().libraries;
  return { libraryRoot: planOf().workspaceRoot, importName: first.name, sourceDir: first.sourceDir, entryFile: first.entryPoints[0].entryFile, planOf, only };
}

module.exports = { previewPaths, libraryFields };
