/**
 * Finds the lint and test runners of the library. A `command` in the config wins. Else:
 * - angular.json: the project whose root holds library.sourceDir; its `lint` target with an
 *   ESLint builder (lintFilePatterns, eslintConfig) and its `test` target with the
 *   `@angular/build:unit-test` builder and the Vitest runner (delta runs with --include);
 * - else an eslint.config.* file in the library root: lint every .ts and .html in sourceDir.
 * A runner that is on but not found stops with a clear line that says what to set.
 */
const fs = require('fs');
const path = require('path');
const { toPosix } = require('./library-paths.cjs');

const ESLINT_CONFIGS = ['eslint.config.js', 'eslint.config.cjs', 'eslint.config.mjs'];

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/** The angular.json project that holds the source folder, as { name, root, architect }. */
function findAngularProject(config) {
  const workspace = readJson(path.join(config.libraryRoot, 'angular.json'));
  if (!workspace || !workspace.projects) return null;
  const projects = Object.entries(workspace.projects).map(([name, project]) => ({ name, root: project.root || '', architect: project.architect || project.targets || {} }));
  const holds = (project) => project.root && config.sourceDir.startsWith(path.join(config.libraryRoot, project.root) + path.sep);
  return projects.find(holds) || null;
}

function detectLint(config, project) {
  const own = config.quality.lint;
  const source = toPosix(path.relative(config.libraryRoot, config.sourceDir));
  const sourcePatterns = [`${source}/**/*.ts`, `${source}/**/*.html`];
  if (own.command) return { kind: 'command', command: own.command, patterns: sourcePatterns, fullTargets: [source] };
  const target = project && project.architect.lint;
  if (target && /eslint/.test(target.builder || '')) {
    const options = target.options || {};
    const patterns = options.lintFilePatterns || [`${project.root}/**/*.ts`, `${project.root}/**/*.html`];
    return { kind: 'eslint', patterns, fullTargets: patterns, configFile: options.eslintConfig ? path.join(config.libraryRoot, options.eslintConfig) : null };
  }
  if (ESLINT_CONFIGS.some((name) => fs.existsSync(path.join(config.libraryRoot, name)))) {
    return { kind: 'eslint', patterns: sourcePatterns, fullTargets: sourcePatterns, configFile: null };
  }
  throw new Error('quality.lint: no ESLint set-up found (no lint target in angular.json, no eslint.config.js). Set quality.lint.command.');
}

function detectTests(config, project) {
  const own = config.quality.tests;
  const specRoot = project ? path.join(config.libraryRoot, project.root) : config.sourceDir;
  if (own.command) return { kind: 'command', command: own.command, hasDelta: own.command.includes('{specs}'), specRoot, fullRunFiles: [] };
  const target = project && project.architect.test;
  const options = (target && target.options) || {};
  if (target && target.builder === '@angular/build:unit-test' && (options.runner || 'vitest') === 'vitest') {
    const shared = [options.tsConfig, options.providersFile, options.runnerConfig, ...(options.setupFiles || [])];
    const fullRunFiles = shared.filter((file) => typeof file === 'string').map((file) => path.join(config.libraryRoot, file));
    return { kind: 'angular', project: project.name, hasDelta: true, specRoot, fullRunFiles };
  }
  const builder = target ? target.builder : 'none';
  throw new Error(`quality.tests: the test target (builder ${builder}) is not the Angular unit-test builder with Vitest. Set quality.tests.command.`);
}

/** The project folder ("projects/my-lib/"): it cuts the paths of reports made on another machine. */
function anchorOf(config, project = findAngularProject(config)) {
  const folder = project ? project.root : path.relative(config.libraryRoot, config.sourceDir);
  return `${toPosix(folder).replace(/\/$/, '')}/`;
}

/**
 * @returns {{ anchor: string, lint: object | null, tests: object | null }}
 * `anchor` is the project folder ("projects/my-lib/"), to read reports made on another machine.
 */
function detectRunners(config) {
  const project = findAngularProject(config);
  return {
    anchor: anchorOf(config, project),
    lint: config.quality.lint.isEnabled ? detectLint(config, project) : null,
    tests: config.quality.tests.isEnabled ? detectTests(config, project) : null,
  };
}

module.exports = { detectRunners, anchorOf };
