#!/usr/bin/env node
/**
 * The test site of the Bundle page check: a dev server with --shell-only on a free port, for the
 * sample library (examples/ui-kit) with the analysis of the sample app (examples/demo-app):
 * - .cache/live-checks/bundle/neo-docs.config.json: the config (data in the site folder, so the data
 *   of the main dev server is not touched; `analyze.enabled` as the check wants it);
 * - .cache/live-checks/bundle/site/: links to the shell (index.html, js/, css/) and the data folder.
 * The analysis comes from `neo-docs analyze` on the same config (a real ng build of the app).
 */
const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { ROOT } = require('../../../../../preview/tools/read-config.cjs');

const SITE = {
  folder: path.join(ROOT, '.cache/live-checks/bundle'),
  configFile: path.join(ROOT, '.cache/live-checks/bundle/neo-docs.config.json'),
  siteRoot: path.join(ROOT, '.cache/live-checks/bundle/site'),
  cli: path.join(ROOT, 'prototype/tools/cli/neo-docs.cjs'),
};
const SHELL_FILES = ['index.html', 'js', 'css'];

/** Writes the config with the analysis on or off. */
function writeConfig(isEnabled) {
  const config = {
    library: { root: path.join(ROOT, 'examples/ui-kit'), entry: 'src/public-api.ts', sourceDir: 'src/lib', importName: '@ng-nomads/ui-kit' },
    components: { include: ['**'], publicOnly: true },
    workspace: { root: path.join(ROOT, 'examples/demo-app') },
    data: 'site/data/library.json',
    analyze: { enabled: isEnabled },
  };
  fs.writeFileSync(SITE.configFile, `${JSON.stringify(config, null, 2)}\n`);
}

/** The site folder: links to the shell, and an empty data folder. */
function prepareSite() {
  fs.mkdirSync(path.join(SITE.siteRoot, 'data'), { recursive: true });
  SHELL_FILES.forEach((name) => {
    const link = path.join(SITE.siteRoot, name);
    fs.rmSync(link, { recursive: true, force: true });
    fs.symlinkSync(path.join(ROOT, 'prototype', name), link, 'junction');
  });
  writeConfig(true);
}

/** Runs `neo-docs analyze` on the config. Returns { status, output }. */
function runAnalyze() {
  const result = spawnSync(process.execPath, [SITE.cli, 'analyze', '--config', SITE.configFile], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { status: result.status, output: `${result.stdout || ''}${result.stderr || ''}` };
}

/** Starts the dev server; resolves with { url, stop } when it prints its address. */
function startServer(port) {
  const child = spawn(process.execPath, [SITE.cli, 'dev', '--config', SITE.configFile, '--site', SITE.siteRoot, '--shell-only', '--port', String(port), '--strict-port'], { cwd: ROOT });
  return new Promise((resolve, reject) => {
    let output = '';
    const timer = setTimeout(() => { child.kill(); reject(new Error(`the dev server did not start: ${output.slice(-400)}`)); }, 60000);
    const onData = (chunk) => {
      output += chunk;
      if (/neo-docs dev: watching/.test(output)) { clearTimeout(timer); resolve({ url: `http://localhost:${port}/`, stop: () => child.kill() }); }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
  });
}

module.exports = { SITE, prepareSite, writeConfig, runAnalyze, startServer };
