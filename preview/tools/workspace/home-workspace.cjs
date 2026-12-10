/**
 * The parts that every preview workspace shares:
 * - the home workspace of a one-library config. In the checkout it is preview/ itself. Installed, it
 *   is `.neo-docs/preview/` in the project (install/work-folders.cjs): a copy of the package's src/,
 *   angular.json and tsconfig.json, so the package folder is only read;
 * - the node_modules link of a workspace: to the node_modules that has @angular/core, from the
 *   library (or `workspace.modules`) folder up. So Angular, TypeScript and esbuild are the project's;
 * - the Angular CLI of a workspace and the program of a generate step.
 */
const fs = require('fs');
const path = require('path');
const { PREVIEW, FOLDERS } = require('../read-config.cjs');
const { syncFolder, writeIfChanged } = require('../generate/write-if-changed.cjs');
const { angularModulesOf } = require('../../../prototype/tools/install/load-module.cjs');

/** Installed: copies the preview app of the package into the home workspace. The checkout uses preview/ itself. */
function setUpHome(home) {
  if (path.resolve(home) === path.resolve(PREVIEW)) return;
  syncFolder(path.join(PREVIEW, 'src'), path.join(home, 'src'));
  writeIfChanged(path.join(home, 'tsconfig.json'), fs.readFileSync(path.join(PREVIEW, 'tsconfig.json')));
  writeIfChanged(path.join(home, 'angular.json'), fs.readFileSync(path.join(PREVIEW, 'angular.json')));
}

/**
 * `<workspace>/node_modules`: a link to the node_modules with Angular (angularModulesOf). A real folder
 * there is kept as it is. A link to another folder is replaced.
 */
function linkModules(workspace, modulesRoot) {
  const target = angularModulesOf(modulesRoot);
  if (!fs.existsSync(target)) throw new Error(`${target} is missing. Run npm install (or npm ci) in the project, or set "workspace.modules" in the config to a folder with node_modules.`);
  const link = path.join(workspace.dir, 'node_modules');
  const current = fs.lstatSync(link, { throwIfNoEntry: false });
  if (current && !current.isSymbolicLink()) return;
  if (current && fs.existsSync(link) && fs.realpathSync(link) === fs.realpathSync(target)) return;
  if (current) fs.rmSync(link);
  fs.mkdirSync(workspace.dir, { recursive: true });
  fs.symlinkSync(target, link, 'junction');
}

/** The Angular CLI of a workspace (through its node_modules link), with a clear error when it is missing. */
function ngOf(workspace) {
  const ng = path.join(workspace.dir, 'node_modules/@angular/cli/bin/ng.js');
  if (!fs.existsSync(ng)) throw new Error(`The project has no Angular CLI (${ng}). Install @angular/cli and @angular/build in the project.`);
  return ng;
}

/**
 * The program of a generate step (`preview.generate[].run`). A relative path is relative to preview/
 * in the checkout (as before), and to the config folder when installed.
 */
function stepProgram(config, step) {
  return path.resolve(FOLDERS.isInstalled ? path.dirname(config.file) : PREVIEW, step.run);
}

module.exports = { setUpHome, linkModules, ngOf, stepProgram };
