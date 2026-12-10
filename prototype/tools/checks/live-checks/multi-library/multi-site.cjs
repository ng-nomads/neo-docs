#!/usr/bin/env node
/**
 * The site folder of the multi-library test site (trial-multi/neo-docs.config.json: the angular-cli
 * fixture workspace, 3 libraries). `neo-docs dev --site` serves it:
 * - .cache/trial-multi/site/index.html, js/, css/: links to prototype/ (the shell of today);
 * - .cache/trial-multi/site/data/: the data that the dev server writes (config `data`).
 * The fixture has no node_modules of its own: a git-ignored link to the node_modules of the trial
 * library gives it TypeScript and Angular (read only), as the fixture tests do with `modulesRoot`.
 * `npm run dev:multi` runs this, then the dev server on :8890 with --shell-only (no preview build,
 * so the preview inputs of the main dev server stay as they are).
 */
const fs = require('fs');
const path = require('path');
const { readConfig, ROOT } = require('../../../../../preview/tools/read-config.cjs');

const MULTI = {
  configFile: path.join(ROOT, 'trial-multi/neo-docs.config.json'),
  siteRoot: path.join(ROOT, '.cache/trial-multi/site'),
  workspace: path.join(ROOT, 'prototype/tools/extract/fixtures/multi-library/angular-cli'),
};
const SHELL_FILES = ['index.html', 'js', 'css'];

/** A link, made again when it points somewhere else. */
function linkTo(target, link) {
  const current = fs.existsSync(link) || isLink(link) ? fs.readlinkSync(link, { encoding: 'utf8' }) : null;
  if (current === target) return;
  if (current !== null) fs.rmSync(link, { force: true });
  fs.symlinkSync(target, link, 'junction');
}

function isLink(file) {
  try { return fs.lstatSync(file).isSymbolicLink(); } catch { return false; }
}

/**
 * Makes the site folder and the node_modules link of the fixture. Returns the paths.
 *
 * @returns {{ configFile: string, siteRoot: string, workspace: string }}
 */
function prepareMultiSite() {
  const modules = path.join(readConfig().libraryRoot, 'node_modules');
  linkTo(modules, path.join(MULTI.workspace, 'node_modules'));
  fs.mkdirSync(path.join(MULTI.siteRoot, 'data'), { recursive: true });
  SHELL_FILES.forEach((name) => linkTo(path.join(ROOT, 'prototype', name), path.join(MULTI.siteRoot, name)));
  return MULTI;
}

if (require.main === module) {
  const { siteRoot } = prepareMultiSite();
  console.log(`multi-library site folder: ${path.relative(ROOT, siteRoot)}`);
}

module.exports = { prepareMultiSite, MULTI };
