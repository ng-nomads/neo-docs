/**
 * Where neo-docs writes its work files. Two modes:
 * - checkout (a git clone of neo-docs): as before. The preview builds in preview/, the dev data is in
 *   prototype/data/, caches are in .cache/ and preview/.cache/.
 * - installed (an npm package in a node_modules folder, also the npx cache): the package folder is
 *   only read. Everything is written below the project of the config, in `<project>/.neo-docs/`:
 *     preview/      the Angular workspace of a one-library config (a copy of the package preview/)
 *     workspaces/   the Angular workspaces of a config with more than one library
 *     site/         the dev site data (data/, preview/); the dev server shows it over the shell
 *     cache/        font downloads, quality results, compile checks
 *   The folder has its own .gitignore, so git does not see it.
 * NEO_DOCS_INSTALLED=1 (or 0) sets the mode by hand.
 */
const fs = require('fs');
const path = require('path');

/** The neo-docs package folder (read only when installed). */
const PACKAGE_ROOT = path.join(__dirname, '../../..');
const WORK_NAME = '.neo-docs';
const CONFIG_NAME = 'neo-docs.config.json';
/** The config of a project with no config file: find every library from the project root. */
const DEFAULT_CONFIG = { $comment: 'Made by neo-docs: no neo-docs.config.json in the project. Add one to change the defaults.', workspace: { root: '..' } };

function isInstalled() {
  if (process.env.NEO_DOCS_INSTALLED) return process.env.NEO_DOCS_INSTALLED === '1';
  return PACKAGE_ROOT.split(path.sep).includes('node_modules');
}

/** The work folder of a config: `<config folder>/.neo-docs`, or the folder itself for the default config. */
function workFolderOf(configFile) {
  const folder = path.dirname(path.resolve(configFile));
  return path.basename(folder) === WORK_NAME ? folder : path.join(folder, WORK_NAME);
}

/** The project of a config: the folder that holds the work folder. Paths in messages are relative to it. */
const projectFolderOf = (configFile) => path.dirname(workFolderOf(configFile));

/** Makes a work folder, with a .gitignore that ignores all of it. */
function ensureWorkFolder(folder) {
  fs.mkdirSync(folder, { recursive: true });
  const ignore = path.join(folder, '.gitignore');
  if (!fs.existsSync(ignore)) fs.writeFileSync(ignore, '# Work files of neo-docs (preview build, dev data, caches). Safe to delete.\n*\n');
  return folder;
}

/**
 * The config file when no --config and no NEO_DOCS_CONFIG is given, in an installed package:
 * `neo-docs.config.json` in the working folder, else a default config in `.neo-docs/` (written once).
 */
function defaultConfigFile(cwd = process.cwd()) {
  const own = path.join(cwd, CONFIG_NAME);
  if (fs.existsSync(own)) return own;
  const made = path.join(cwd, WORK_NAME, CONFIG_NAME);
  if (!fs.existsSync(made)) {
    ensureWorkFolder(path.dirname(made));
    fs.writeFileSync(made, `${JSON.stringify(DEFAULT_CONFIG, null, 2)}\n`);
  }
  return made;
}

/**
 * The write folders for a config.
 * @returns {{ isInstalled, work, base, cache, home, fontCache, workspaces, site }}
 *   base: messages and extract paths are relative to it; home: the Angular workspace of one library;
 *   site: the dev site folder for data/ and preview/ (null in the checkout: the shell folder holds them)
 */
function workFolders(configFile) {
  if (!isInstalled()) {
    const preview = path.join(PACKAGE_ROOT, 'preview');
    return {
      isInstalled: false, work: null, base: PACKAGE_ROOT, cache: path.join(PACKAGE_ROOT, '.cache'), home: preview,
      fontCache: path.join(preview, '.cache/fonts'), workspaces: path.join(preview, '.cache/workspaces'), site: null,
    };
  }
  const work = workFolderOf(configFile);
  return {
    isInstalled: true, work, base: projectFolderOf(configFile), cache: path.join(work, 'cache'), home: path.join(work, 'preview'),
    fontCache: path.join(work, 'cache/fonts'), workspaces: path.join(work, 'workspaces'), site: path.join(work, 'site'),
  };
}

module.exports = { workFolders, workFolderOf, ensureWorkFolder, defaultConfigFile, isInstalled, PACKAGE_ROOT, WORK_NAME };
