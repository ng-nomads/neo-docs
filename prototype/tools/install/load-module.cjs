/**
 * Finds the packages that neo-docs uses. Two kinds:
 * - tools of neo-docs (marked, prismjs, yaml, esbuild, mermaid): the dependencies of the neo-docs
 *   package first, then the project. So the output does not change with the project's versions.
 * - Angular and TypeScript (peer dependencies): always from the project, because the preview and the
 *   extractor must use the compiler that builds the library. Node resolution walks up from the
 *   project folder, so a hoisted node_modules (a monorepo) is found too.
 */
const fs = require('fs');
const path = require('path');
const { PACKAGE_ROOT } = require('./work-folders.cjs');

/** The path of a package (or a file in it) for require, or null. */
function resolveFrom(request, roots) {
  for (const root of roots.filter(Boolean)) {
    try { return require.resolve(request, { paths: [root] }); } catch { /* try the next root */ }
  }
  return null;
}

/** A tool of neo-docs: its own dependency, else the project's copy. */
function requireTool(request, projectRoot = null) {
  const file = resolveFrom(request, [PACKAGE_ROOT, projectRoot]);
  if (!file) throw new Error(`neo-docs cannot find the package "${request}". Run npm install in the neo-docs package (or in the project).`);
  return require(file);
}

/** A package of the project (Angular, TypeScript). The error names what to install. */
function resolveProjectFile(request, projectRoot) {
  const file = resolveFrom(request, [projectRoot]);
  if (!file) throw new Error(`neo-docs cannot find "${request}" from ${projectRoot}. Install it in the project (npm install), or set "workspace.modules" in the config to a folder with node_modules.`);
  return file;
}

/** The folder of a project package: `<folder>/node_modules/<name>` as Node finds it from projectRoot. */
const projectPackageFolder = (name, projectRoot) => path.dirname(resolveProjectFile(`${name}/package.json`, projectRoot));

/**
 * The node_modules folder that gives Angular to a project: the first one from `start` up that has
 * @angular/core. Falls back to `<start>/node_modules` (the caller then reports it missing).
 */
function angularModulesOf(start) {
  for (let folder = path.resolve(start); ; folder = path.dirname(folder)) {
    const modules = path.join(folder, 'node_modules');
    if (fs.existsSync(path.join(modules, '@angular/core/package.json'))) return modules;
    if (path.dirname(folder) === folder) return path.join(path.resolve(start), 'node_modules');
  }
}

/** True when the project has the package (for example zone.js: the preview then uses zone change detection by default). */
const hasProjectPackage = (name, projectRoot) => Boolean(resolveFrom(`${name}/package.json`, [projectRoot]));

module.exports = { hasProjectPackage, requireTool, resolveProjectFile, projectPackageFolder, angularModulesOf, resolveFrom };
