/**
 * The builds of the multi-library build check: a config for the angular-cli fixture (three libraries,
 * docs/MULTI-LIBRARY.md 10.1), then `neo-docs build` in its forms. The fixture has no node_modules, so
 * the config takes Angular and TypeScript from the trial library (`workspace.modules`).
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { readConfig } = require('../../../../../preview/tools/read-config.cjs');
const { listFiles } = require('../../../../../preview/tools/generate/write-if-changed.cjs');
const { hashOf } = require('../../../cli/site-build/hashed-file.cjs');

const FIXTURE = path.join(__dirname, '../../../extract/fixtures/multi-library/angular-cli');
const CLI = path.join(__dirname, '../../../cli/neo-docs.cjs');

/**
 * Writes a check config: the fixture config, its workspace, the trial node_modules, and data and preview
 * folders inside the check folder (so the trial data and preview are not touched).
 * @param extra settings to lay over `libraries.settings` (for example a forced preview group)
 */
function writeCheckConfig(folder, name, extra = {}) {
  const fixture = JSON.parse(fs.readFileSync(path.join(FIXTURE, 'neo-docs.config.json'), 'utf8'));
  const settings = { ...fixture.libraries.settings };
  Object.entries(extra).forEach(([key, value]) => { settings[key] = { ...settings[key], preview: { ...(settings[key] || {}).preview, ...value.preview } }; });
  const config = {
    ...fixture,
    libraries: { ...fixture.libraries, settings },
    workspace: { root: FIXTURE, modules: readConfig().libraryRoot },
    data: path.join(folder, `${name}-data/library.json`),
    preview: { outputPath: path.join(folder, `${name}-preview`) },
  };
  const file = path.join(folder, `${name}.config.json`);
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(config, null, 1));
  return file;
}

/** Runs `neo-docs build` with the given options. Returns { seconds, output }. */
function runBuild(args) {
  const started = Date.now();
  try {
    const output = execFileSync(process.execPath, [CLI, 'build', ...args], { encoding: 'utf8', stdio: 'pipe', maxBuffer: 64 * 1024 * 1024 });
    return { seconds: (Date.now() - started) / 1000, output };
  } catch (error) {
    throw new Error(`neo-docs build ${args.join(' ')} failed: ${String(error.stdout || error.message).trim().split('\n').slice(-4).join(' / ')}`);
  }
}

/** relative file -> content hash of every file below a folder. */
function hashFolder(folder) {
  return Object.fromEntries(listFiles(folder).sort().map((file) => [file, hashOf(fs.readFileSync(path.join(folder, file)))]));
}

/** The files that differ between two folders (added, removed or changed). */
function differentFiles(first, second) {
  const one = hashFolder(first);
  const two = hashFolder(second);
  return [...new Set([...Object.keys(one), ...Object.keys(two)])].filter((file) => one[file] !== two[file]);
}

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

module.exports = { writeCheckConfig, runBuild, differentFiles, readJson, FIXTURE };
