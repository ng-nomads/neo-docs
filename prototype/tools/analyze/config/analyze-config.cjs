/*
 * The optional `analyze` block of the config: the production bundle analyzer (docs/PLAN.md 4.b).
 *
 *   "analyze": { "enabled": true, "project": "demo-app", "configuration": "production", "statsFile": "dist/demo-app/browser-stats.json" }
 *
 * - enabled: true shows the Bundle page: `neo-docs build` runs the analysis, `neo-docs dev` shows the
 *   last one. Default false: build and dev do not run or read an analysis, and the site has no
 *   Bundle page. `neo-docs analyze` runs in both cases.
 * - project: the application project of angular.json. Default: the only application project.
 * - configuration: the build configuration. Default "production".
 * - statsFile: an esbuild stats file that a build wrote before (`ng build --stats-json`). Then
 *   neo-docs does not build; the output files must be next to it (in its `browser` folder).
 * The Angular workspace is `workspace.root`, else the folder of the config file.
 * A wrong value stops with one sentence that names the key.
 */
const path = require('path');

const KNOWN = ['enabled', 'project', 'configuration', 'statsFile'];

function fail(message) {
  throw new Error(`Config error: ${message}`);
}

/** A text option: undefined, or a text that is not empty. */
function textOption(raw, key) {
  const value = raw[key];
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !value.trim()) fail(`analyze.${key} must be a text, for example ${key === 'statsFile' ? '"dist/app/browser-stats.json"' : '"production"'}.`);
  return value.trim();
}

/**
 * @param {Record<string, any>} config the config object
 * @param {string} configFile the config file (absolute)
 * @returns {{ isEnabled: boolean, project: string | null, configuration: string, statsFile: string | null, root: string }}
 */
function readAnalyzeConfig(config, configFile) {
  const raw = config.analyze === undefined ? {} : config.analyze;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail('analyze must be an object, for example { "enabled": true }.');
  Object.keys(raw).filter((key) => !key.startsWith('$') && !KNOWN.includes(key))
    .forEach((key) => fail(`analyze.${key} is not a known option. Known options: ${KNOWN.join(', ')}.`));
  if (raw.enabled !== undefined && typeof raw.enabled !== 'boolean') fail('analyze.enabled must be true or false.');
  const configDir = path.dirname(configFile);
  const workspace = config.workspace && typeof config.workspace.root === 'string' ? config.workspace.root : '.';
  const statsFile = textOption(raw, 'statsFile');
  return {
    isEnabled: raw.enabled === true,
    project: textOption(raw, 'project') || null,
    configuration: textOption(raw, 'configuration') || 'production',
    statsFile: statsFile ? path.resolve(configDir, statsFile) : null,
    root: path.resolve(configDir, workspace),
  };
}

module.exports = { readAnalyzeConfig };
