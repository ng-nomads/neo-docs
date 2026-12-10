/*
 * The projects of an Angular CLI workspace (angular.json) and of an Nx workspace (project.json
 * files). Read only: Nx and the Angular CLI do not run. Each project becomes one candidate:
 *   { project, root, type, ngPackageFile, tsConfig, prefix }
 * `root` and the files are relative to the workspace root, with "/" between folders.
 * find-libraries.cjs keeps the candidates of type "library" that have an ng-package.json.
 */
const fs = require('fs');
const path = require('path');
const { readJsonFile } = require('./read-json.cjs');

/** The build targets that ng-packagr runs (Angular CLI and Nx). */
const PACKAGE_BUILDERS = new Set([
  '@angular/build:ng-packagr', '@angular-devkit/build-angular:ng-packagr',
  '@nx/angular:package', '@nx/angular:ng-packagr-lite', '@nrwl/angular:package', '@nrwl/angular:ng-packagr-lite',
]);
/** Folders that a workspace walk never enters (and dot folders). */
const SKIPPED_FOLDERS = new Set(['node_modules', 'dist']);

const toPosix = (file) => file.split(path.sep).join('/');
const isSkipped = (name) => SKIPPED_FOLDERS.has(name) || name.startsWith('.');

/** Every file with this name under the root, sorted by path. Skipped folders are not entered. */
function findFilesNamed(root, fileName) {
  const found = [];
  const visit = (folder) => {
    for (const dirent of fs.readdirSync(folder, { withFileTypes: true })) {
      if (dirent.isDirectory() && !isSkipped(dirent.name)) visit(path.join(folder, dirent.name));
      else if (dirent.isFile() && dirent.name === fileName) found.push(path.join(folder, dirent.name));
    }
  };
  visit(root);
  return found.sort();
}

/** The build target of a project: `architect.build` (Angular CLI) or `targets.build` (Nx). */
function buildTargetOf(project) {
  const targets = project.architect || project.targets || {};
  return targets.build || null;
}

/** The candidate of one project; `root` is relative to the workspace root. */
function makeCandidate(name, project, root) {
  const build = buildTargetOf(project);
  const options = (build && build.options) || {};
  const builder = build && (build.builder || build.executor);
  return {
    project: name,
    root: toPosix(root).replace(/\/$/, ''),
    type: project.projectType || null,
    builder: builder || null,
    isPackageBuild: PACKAGE_BUILDERS.has(builder),
    ngPackageFile: options.project ? toPosix(options.project) : null,
    tsConfig: options.tsConfig ? toPosix(options.tsConfig) : null,
    prefix: project.prefix || null,
  };
}

/** The projects of angular.json in file order, or null when there is no angular.json. */
function readAngularProjects(workspaceRoot) {
  const workspace = readJsonFile(path.join(workspaceRoot, 'angular.json'));
  if (!workspace) return null;
  return Object.entries(workspace.projects || {}).map(([name, project]) => makeCandidate(name, project, project.root || ''));
}

/** The projects of every project.json under the workspace root (sorted by path), or null when there is none. */
function readNxProjects(workspaceRoot) {
  const files = findFilesNamed(workspaceRoot, 'project.json');
  if (!files.length) return null;
  return files.map((file) => {
    const project = readJsonFile(file) || {};
    const root = path.relative(workspaceRoot, path.dirname(file));
    return makeCandidate(project.name || path.basename(path.dirname(file)), project, root);
  });
}

module.exports = { readAngularProjects, readNxProjects, findFilesNamed, toPosix, isSkipped };
