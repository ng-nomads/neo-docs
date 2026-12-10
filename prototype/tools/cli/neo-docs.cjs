#!/usr/bin/env node
/**
 * neo-docs command line (prototype of PLAN.md section 8.1).
 *
 *   neo-docs dev   [--config <file>] [--port 8888] [--strict-port] [--site <folder>] [--shell-only]
 *       Port: --port, else NEO_DOCS_PORT or PORT, else 8888. A port in use moves to the next free one,
 *       unless --strict-port is given.
 *       Serves the site on http://localhost:<port>/ (bound to 127.0.0.1), watches the library and
 *       the docs, rebuilds what a change needs, and updates the open pages in place. With quality
 *       on in the config, it also lints and tests the saved files (prototype/tools/quality/).
 *       --shell-only: no preview build, only the shell data (the stage uses the site's last preview).
 *   neo-docs build [--config <file>] [--out <folder>] [--library <slug or package>]... [--split] [--cache <folder>]
 *       One static site folder: minified, content-hashed assets, self-hosted fonts, no dev code.
 *       --library (repeatable): only these libraries. --split: one site per library in <out>/<slug>/,
 *       with relative links (../<slug>/) between them. --cache: copy a site whose key did not change
 *       from the cache folder (cli/site-build/libraries/build-cache.cjs).
 *   neo-docs dev ... [--library <slug or package>]...  only these libraries (a faster start).
 *   neo-docs check [--config <file>] [--library <slug or package>]...
 *       The docs check (tools/checks/check-docs.cjs), per library, then the workspace checks.
 *   neo-docs libraries [--config <file>] [--json] [--changed <git ref>]
 *       The libraries the config documents, their entry points, preview groups and skipped projects,
 *       and why (cli/libraries/print-libraries.cjs). Read only. Exit 1 on a config error.
 *       --changed: only the slugs of the libraries that changed since the ref (and their users).
 *   neo-docs analyze [--config <file>] [--project <name>] [--stats <file>] [--out <folder>]
 *       The production bundle analyzer (tools/analyze/): ng build of the app with --stats-json, then
 *       analyze.json and a summary. Exit 1 when a budget has an error. `analyze.enabled: true` in the
 *       config shows the analysis on the Bundle page of the site.
 *
 * The config is --config <file>, else NEO_DOCS_CONFIG, else (checkout) trial/neo-docs.config.json,
 * (installed) neo-docs.config.json in the working folder, else a default config that documents every
 * library of the working folder. Installed, neo-docs writes only in the project: `.neo-docs/` (work
 * files) and the build output (default dist/neo-docs). See prototype/tools/install/work-folders.cjs.
 * Run it with node: `node prototype/tools/cli/neo-docs.cjs dev`, or `npx neo-docs dev` when installed.
 */
const path = require('path');

const PROTOTYPE = path.join(__dirname, '../..');

/** The default build output: site/ in the checkout, dist/neo-docs in the project when installed. */
function defaultOutDir() {
  const { ROOT, FOLDERS } = require('../../../preview/tools/read-config.cjs');
  return FOLDERS.isInstalled ? path.join(ROOT, 'dist/neo-docs') : path.join(PROTOTYPE, '../site');
}

function optionOf(name, fallback) {
  const at = process.argv.indexOf(`--${name}`);
  return at > 0 && process.argv[at + 1] ? process.argv[at + 1] : fallback;
}

const COMMANDS = {
  analyze: async () => {
    const { configFile } = require('../../../preview/tools/read-config.cjs');
    const options = { configFile: configFile(), project: optionOf('project', undefined), statsFile: optionOf('stats', undefined), outFolder: optionOf('out', undefined) };
    process.exitCode = await require('../analyze/analyze-command.cjs').analyzeCommand(options);
  },
  dev: () => require('./dev/start-dev.cjs').startDev({
    siteRoot: path.resolve(optionOf('site', PROTOTYPE)),
    port: require('./dev/server/listen-port.cjs').readWantedPort(optionOf('port', undefined)),
    isStrictPort: process.argv.includes('--strict-port'),
    isShellOnly: process.argv.includes('--shell-only'),
  }),
  build: () => {
    const options = { siteRoot: path.resolve(optionOf('site', PROTOTYPE)), outDir: path.resolve(optionOf('out', null) || defaultOutDir()) };
    const cacheDir = optionOf('cache', null);
    const libraries = require('./site-build/libraries/build-libraries.cjs');
    if (process.argv.includes('--split')) return libraries.buildSplitSites({ ...options, cacheDir: cacheDir && path.resolve(cacheDir) });
    if (cacheDir) return libraries.buildCachedSite({ ...options, cacheDir: path.resolve(cacheDir) });
    return require('./site-build/build-site.cjs').buildSite(options);
  },
  check: () => {
    const { readConfig } = require('../../../preview/tools/read-config.cjs');
    const config = readConfig();
    const filter = config.libraryFilter.flatMap((value) => ['--library', value]);
    process.argv = [process.argv[0], path.join(__dirname, '../checks/check-docs.cjs'), config.libraryRoot, config.sourceDir, config.file, ...filter];
    require('../checks/check-docs.cjs');
  },
  libraries: () => {
    const { configFile } = require('../../../preview/tools/read-config.cjs');
    process.exitCode = require('./libraries/print-libraries.cjs').printLibraries(configFile(), { isJson: process.argv.includes('--json'), changedSince: optionOf('changed', null) });
  },
};

const command = process.argv[2];
if (!Object.hasOwn(COMMANDS, command)) {
  console.log('Usage: neo-docs <dev | build | check | libraries | analyze> [--config <file>] [--library <slug>]... [--port <n>] [--strict-port] [--out <folder>] [--split] [--cache <folder>] [--json] [--changed <git ref>] [--project <name>] [--stats <file>]');
  process.exit(command ? 1 : 0);
}
Promise.resolve().then(() => COMMANDS[command]()).catch((error) => {
  console.error(`neo-docs ${command}: ${error.message}`);
  process.exitCode = 1;
});
