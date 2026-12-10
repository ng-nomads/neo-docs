/*
 * The application projects of an Angular CLI workspace (angular.json), for `neo-docs analyze`:
 * the project to analyze, its builder and the budgets of a build configuration. Read only.
 */
const fs = require('fs');
const path = require('path');
const { readJsonFile } = require('../../extract/workspace/read-json.cjs');
const { angularModulesOf } = require('../../install/load-module.cjs');

/** The builders that write an esbuild stats file (`--stats-json`). */
const ESBUILD_BUILDERS = new Set(['@angular/build:application', '@angular-devkit/build-angular:application']);
const WEBPACK_BUILDERS = new Set(['@angular-devkit/build-angular:browser', '@angular-devkit/build-angular:browser-esbuild']);

/** The parsed angular.json, or a clear error. */
function readWorkspace(root) {
  const workspace = readJsonFile(path.join(root, 'angular.json'));
  if (!workspace) throw new Error(`There is no angular.json in ${root}. neo-docs analyze needs an Angular CLI workspace. Set "workspace.root" in the config, or run it in the workspace folder.`);
  return workspace;
}

/** The names of the application projects, in file order. */
const applicationNames = (workspace) => Object.entries(workspace.projects || {})
  .filter(([, project]) => project && project.projectType === 'application').map(([name]) => name);

/**
 * The project to analyze: the wanted name, else the only application project.
 * @param {string} root the workspace folder
 * @param {string | null} wanted `--project` or `analyze.project`
 * @returns {{ name: string, build: Record<string, any> }}
 */
function pickProject(root, wanted) {
  const workspace = readWorkspace(root);
  const names = applicationNames(workspace);
  if (!names.length) throw new Error(`angular.json in ${root} has no application project (projectType "application").`);
  if (!wanted && names.length > 1) throw new Error(`angular.json has ${names.length} application projects: ${names.join(', ')}. Choose one with --project <name> or "analyze": { "project": "<name>" }.`);
  const name = wanted || names[0];
  if (!names.includes(name)) throw new Error(`"${name}" is not an application project of angular.json. Application projects: ${names.join(', ')}.`);
  const targets = workspace.projects[name].architect || workspace.projects[name].targets || {};
  if (!targets.build) throw new Error(`The project "${name}" has no build target in angular.json.`);
  return { name, build: targets.build };
}

/** Stops with a clear line when the builder does not write an esbuild stats file. */
function checkBuilder(projectName, build) {
  const builder = build.builder || build.executor || '';
  if (ESBUILD_BUILDERS.has(builder)) return builder;
  if (WEBPACK_BUILDERS.has(builder)) throw new Error(`The project "${projectName}" uses the builder ${builder}. neo-docs analyze does not support it yet. It supports @angular/build:application (the default since Angular 17).`);
  throw new Error(`The project "${projectName}" uses the builder "${builder}". neo-docs analyze supports only @angular/build:application.`);
}

/** The budgets of a configuration: its own list, else the list of the build options. */
function budgetsOf(build, configuration) {
  const own = build.configurations && build.configurations[configuration];
  if (configuration && build.configurations && !own) throw new Error(`The build target has no configuration "${configuration}". Configurations: ${Object.keys(build.configurations).join(', ')}.`);
  return (own && own.budgets) || (build.options && build.options.budgets) || [];
}

/** The Angular version of the workspace (@angular/core), or null. */
function angularVersion(root) {
  const file = path.join(angularModulesOf(root), '@angular/core/package.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).version : null;
}

module.exports = { pickProject, checkBuilder, budgetsOf, angularVersion, applicationNames };
