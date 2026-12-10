/**
 * The Angular workspace of a preview of more than one library (config forms B and C). A one-library
 * config (form A) builds in preview/ itself, as before. A multi-library config gets its own folder,
 * so its generated files, its Angular cache and its output never touch the preview of another config
 * (for example the trial dev server, which watches preview/generated/):
 *
 *   <workspaces>/<config folder>-<hash>[-<variant>][-<group>]/
 *   (<workspaces>: preview/.cache/workspaces in the checkout, `.neo-docs/workspaces` when installed)
 *     angular.json  tsconfig.json   from preview/, with one style bundle per library (inject: false)
 *     src/          a copy of preview/src/ (only changed files are written)
 *     generated/    the generated inputs (tools/profiles/)
 *     node_modules  a link to the node_modules with Angular, from the modules root (`workspace.modules`) up
 *     .cache/dev-dist, .cache/build-dist   the Angular output of `neo-docs dev` and `neo-docs build`
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { PREVIEW, FOLDERS } = require('../read-config.cjs');
const { syncFolder, writeIfChanged } = require('../generate/write-if-changed.cjs');
const { linkModules } = require('./home-workspace.cjs');
const { angularModulesOf } = require('../../../prototype/tools/install/load-module.cjs');

const WORKSPACES = FOLDERS.workspaces;

const slugOf = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'config';

/**
 * @param configFile the config file (absolute)
 * @param options.group   the preview group name ('' for the default group)
 * @param options.variant '' for the site of all libraries; `split-<slug>` for one site of `--split`
 */
function workspaceOf(configFile, { group = '', variant = '' } = {}) {
  const hash = crypto.createHash('sha256').update(path.resolve(configFile)).digest('hex').slice(0, 8);
  const id = [`${slugOf(path.basename(path.dirname(configFile)))}-${hash}`, variant, group].filter(Boolean).join('-');
  const dir = path.join(WORKSPACES, id);
  return { id, dir, generated: path.join(dir, 'generated'), devDist: path.join(dir, '.cache/dev-dist'), buildDist: path.join(dir, '.cache/build-dist'), stepOutput: path.join(dir, '.cache/generate-steps') };
}

/**
 * The tsconfig paths of the preview: every entry point of every library to its source. When a library
 * is outside the modules root (a test fixture), `*` also maps to the node_modules of the modules root,
 * so its imports of Angular resolve (the extractor does the same, extract/program/load-program.cjs).
 */
function previewPathsOf(plan) {
  const libraries = plan.allLibraries || plan.libraries;
  const paths = Object.fromEntries(libraries.flatMap((library) => library.entryPoints).map((entryPoint) => [entryPoint.importPath, [entryPoint.entryFile]]));
  const isOutside = libraries.some((library) => path.relative(plan.modulesRoot, library.rootDir).startsWith('..'));
  if (isOutside) paths['*'] = [path.join(fs.realpathSync(angularModulesOf(plan.modulesRoot)), '*')];
  return paths;
}

/** angular.json of preview/ with one style bundle per library: each frame links only its own. */
function angularJsonOf(styleBundles) {
  const json = JSON.parse(fs.readFileSync(path.join(PREVIEW, 'angular.json'), 'utf8'));
  const options = json.projects.preview.architect.build.options;
  json.$schema = './node_modules/@angular/cli/lib/config/schema.json';
  options.styles = ['src/styles.scss', ...styleBundles.map((bundle) => ({ input: bundle.input, bundleName: bundle.bundleName, inject: false }))];
  return `${JSON.stringify(json, null, 2)}\n`;
}

/**
 * Makes the workspace folder: src/ copy, angular.json, tsconfig.json, node_modules link.
 * @param workspace     workspaceOf(...)
 * @param options       { modulesRoot, styleBundles } (styleBundles: tools/profiles/profile-hooks.cjs)
 */
function setUpWorkspace(workspace, { modulesRoot, styleBundles }) {
  fs.mkdirSync(workspace.dir, { recursive: true });
  syncFolder(path.join(PREVIEW, 'src'), path.join(workspace.dir, 'src'));
  writeIfChanged(path.join(workspace.dir, 'tsconfig.json'), fs.readFileSync(path.join(PREVIEW, 'tsconfig.json')));
  writeIfChanged(path.join(workspace.dir, 'angular.json'), angularJsonOf(styleBundles));
  linkModules(workspace, modulesRoot);
}

module.exports = { workspaceOf, setUpWorkspace, previewPathsOf, linkModules, WORKSPACES };
