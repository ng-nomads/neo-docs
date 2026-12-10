/*
 * Which libraries one config documents (docs/MULTI-LIBRARY.md 3): the "library plan".
 *   form A  `library: {...}`                 one library, today's meaning (single-library.cjs);
 *   form B  no `library` key                 find every library of the workspace;
 *   form C  `libraries: { include, exclude, order, settings }`  find, then filter and override.
 * A wrong config stops with one sentence (`Config error: ...`). A pattern that does nothing is a
 * warning (`neo-docs check`, `neo-docs libraries`).
 *
 * A library layout: { slug, name, version, title, description, root (relative to the workspace),
 * rootDir, sourceDir, entryPoints: [{ importPath, subPath, folder, entryFile }], dependsOn (slugs),
 * selectorPrefix, settings (the docs config of this library) }.
 */
const path = require('path');
const { readSingleLibrary } = require('./single-library.cjs');
const { readDetectedLibraries } = require('./detected-libraries.cjs');
const { LIBRARY_KEYS, SITE_KEYS } = require('./merge-settings.cjs');
const { slugProblem } = require('../extract/workspace/library-slugs.cjs');
const { keepWantedLibraries } = require('./library-filter.cjs');

const LIBRARIES_KEYS = ['include', 'exclude', 'order', 'settings'];
const WORKSPACE_KEYS = ['root', 'tsconfig', 'modules'];

function fail(message) {
  throw new Error(`Config error: ${message}`);
}

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const ownKeys = (value) => Object.keys(value).filter((key) => !key.startsWith('$'));

function checkKeys(value, known, where) {
  ownKeys(value).filter((key) => !known.includes(key)).forEach((key) => fail(`${where}.${key} is not a known option. Known options: ${known.join(', ')}.`));
}

/** The shape of `libraries` and `workspace`. */
function checkShape(raw) {
  if (raw.library && raw.libraries) fail('use "library" (one library) or "libraries" (find them in the workspace), not both.');
  if (raw.workspace !== undefined && !isObject(raw.workspace)) fail('workspace must be an object, for example { "root": "../my-repo" }.');
  if (isObject(raw.workspace)) checkKeys(raw.workspace, WORKSPACE_KEYS, 'workspace');
  if (raw.libraries === undefined) return;
  if (!isObject(raw.libraries)) fail('libraries must be an object, for example { "include": ["@ng-nomads/*"] }.');
  checkKeys(raw.libraries, LIBRARIES_KEYS, 'libraries');
  ['include', 'exclude', 'order'].forEach((key) => {
    const list = raw.libraries[key];
    if (list !== undefined && !(Array.isArray(list) && list.every((entry) => typeof entry === 'string' && entry.trim()))) fail(`libraries.${key} must be a list of package names, for example ["@ng-nomads/*"].`);
  });
  const settings = raw.libraries.settings;
  if (settings === undefined) return;
  if (!isObject(settings)) fail('libraries.settings must be an object with one block per package name.');
  Object.entries(settings).filter(([name]) => !name.startsWith('$')).forEach(([name, setting]) => {
    if (!isObject(setting)) fail(`libraries.settings."${name}" must be an object.`);
    ownKeys(setting).filter((key) => SITE_KEYS.includes(key)).forEach((key) => fail(`libraries.settings."${name}".${key} is for the whole site; set it at the top level.`));
    checkKeys(setting, LIBRARY_KEYS, `libraries.settings."${name}"`);
  });
}

/** Settings for a package that is not found and has no `root`; slugs that are wrong, reserved or used twice. */
function checkLibraries(raw, plan) {
  const settings = (raw.libraries && raw.libraries.settings) || {};
  const known = new Set(plan.knownNames);
  ownKeys(settings).filter((name) => !known.has(name)).forEach((name) => fail(`libraries.settings."${name}": no library with this package name was found; add "root" to add it by hand.`));
  if (!plan.libraries.length) fail(`no Angular library was found in ${plan.workspaceRoot} (a library needs an ng-package.json); set "library", or "libraries.settings" with a "root".`);
  const used = new Map();
  plan.libraries.forEach((library) => {
    const problem = slugProblem(library.slug);
    if (problem) fail(`${library.name}: ${problem}`);
    if (used.has(library.slug)) fail(`${used.get(library.slug)} and ${library.name} have the same library slug "${library.slug}"; set "slug" for one of them in libraries.settings.`);
    used.set(library.slug, library.name);
  });
}

/**
 * @param raw     the config object
 * @param options.configFile     the config file (absolute)
 * @param options.libraryRoot    form A: the workspace root to use instead of `library.root` (CLI, tests)
 * @param options.sourceDir      form A: the source folder to use instead of `library.sourceDir`
 * @param options.workspaceRoot  forms B and C: the workspace root to use instead of `workspace.root`
 * @param options.only           `--library <slug or package>` values: keep only these libraries (library-filter.cjs)
 * @returns {{ form, workspaceRoot, modulesRoot, detectedFrom, libraries, skipped, warnings }}
 *   modulesRoot: the folder whose node_modules gives TypeScript and Angular (`workspace.modules`, else the workspace root)
 */
function readLibraryPlan(raw, options = {}) {
  checkShape(raw);
  const configDir = path.dirname(options.configFile || '.');
  if (raw.library) {
    const libraryRoot = options.libraryRoot || path.resolve(configDir, raw.library.root);
    const sourceDir = options.sourceDir || path.join(libraryRoot, raw.library.sourceDir);
    const library = readSingleLibrary(raw, { libraryRoot, sourceDir });
    const plan = { form: 'library', workspaceRoot: libraryRoot, modulesRoot: libraryRoot, detectedFrom: 'config', libraries: [library], skipped: [], warnings: [] };
    return keepWantedLibraries(plan, options.only);
  }
  const workspaceRoot = options.workspaceRoot || path.resolve(configDir, (raw.workspace && raw.workspace.root) || '.');
  const modules = raw.workspace && raw.workspace.modules;
  if (modules !== undefined && (typeof modules !== 'string' || !modules.trim())) fail('workspace.modules must be a folder with a node_modules folder, for example "../my-repo".');
  const detected = readDetectedLibraries(raw, { workspaceRoot, configDir });
  const plan = { form: 'libraries', workspaceRoot, modulesRoot: modules ? path.resolve(configDir, modules) : workspaceRoot, ...detected };
  checkLibraries(raw, plan);
  return keepWantedLibraries(plan, options.only);
}

module.exports = { readLibraryPlan };
