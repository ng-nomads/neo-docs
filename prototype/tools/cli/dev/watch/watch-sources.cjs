/**
 * Watches the sources of `neo-docs dev` with fs.watch (recursive; macOS and Windows natively,
 * Linux with Node 20+) and says what each batch of changes needs:
 * - restart: the config file, the providers or stubs file, or the library assets;
 * - extract: library .ts / .html (inputs, slots), any .md (docs, examples), sidecar .json;
 * - refresh: the generated inputs (also for .scss / .css: Tailwind);
 * - generate: a refresh file in the library: the library's generate steps (Tailwind) run too. They
 *   read only the library, so a docs file next to the config does not run them;
 * - expectPreview: a file the Angular build reads (.ts, .html, .scss, .css): a preview rebuild comes;
 * - layout: the layout file (saved note offsets). It needs only the layout data step.
 * It also watches the folders of the `guides.include` globs (README.md at the root: the root
 * itself, not its sub-folders; docs/**: docs/ with its sub-folders), so a guide edit reloads too.
 * Spec files need none of these: only the quality session (quality/) runs them.
 * Output folders (data, preview, generated, caches) are ignored, so a build does not start itself.
 */
const fs = require('fs');
const path = require('path');
const { GENERATED, HOME } = require('../../../../../preview/tools/read-config.cjs');
const { guideWatchFolders } = require('../../../extract/guides/select-guides.cjs');

const BATCH_MS = 120;
const IGNORED = /(^|[/\\])(node_modules|\.git|\.angular|dist|\.cache|coverage)([/\\]|$)|(^|[/\\])\.|~$/;

/** The deepest folder that holds every path. */
function commonFolder(paths) {
  const parts = paths.map((file) => path.resolve(file).split(path.sep));
  const first = parts[0];
  let length = first.length;
  parts.forEach((list) => { let at = 0; while (at < length && list[at] === first[at]) at++; length = at; });
  return first.slice(0, length).join(path.sep) || path.sep;
}

/**
 * The library files the preview build reads: sources, entry, style files and assets, and the folder of
 * every entry point of every library (config.libraryPlan(): a secondary entry point such as `icons/`).
 */
function libraryFolder(config) {
  const entryFolders = config.libraryPlan().libraries.flatMap((library) => library.entryPoints.map((entryPoint) => entryPoint.folder));
  const inLibrary = [config.sourceDir, config.entryFile, ...entryFolders, config.assets, ...config.styles]
    .filter((file) => file && file.startsWith(config.libraryRoot + path.sep));
  return commonFolder(inLibrary);
}

function isOutput(file, config) {
  const outputs = [path.dirname(config.data), config.outputPath, GENERATED, path.join(HOME, '.cache')];
  return outputs.some((folder) => file === folder || file.startsWith(folder + path.sep));
}

function needsOf(files, config) {
  const restartFiles = new Set([config.file, config.providers, config.stubs].filter(Boolean));
  const needs = { restart: false, extract: false, refresh: false, generate: false, expectPreview: false, layout: false };
  for (const file of files) {
    if (file === config.layout) { needs.layout = true; continue; }
    if (file.endsWith('.spec.ts')) continue;
    const extension = path.extname(file);
    if (restartFiles.has(file) || (config.assets && file.startsWith(config.assets + path.sep))) needs.restart = true;
    else if (['.ts', '.html', '.md', '.json'].includes(extension)) needs.extract = true;
    const isRefresh = ['.ts', '.html', '.scss', '.css', '.md', '.json'].includes(extension);
    if (isRefresh) needs.refresh = true;
    if (isRefresh && file.startsWith(config.libraryRoot + path.sep)) needs.generate = true;
    if (['.ts', '.html', '.scss', '.css'].includes(extension)) needs.expectPreview = true;
  }
  return needs;
}

/** The folders to watch: the library sources, the config folder, and the guide folders outside them. */
function watchedFolders(config) {
  const recursive = [...new Set([libraryFolder(config), path.dirname(config.file)])].map((folder) => ({ folder, isRecursive: true }));
  const isCovered = (folder) => recursive.some((watched) => folder === watched.folder || folder.startsWith(watched.folder + path.sep));
  const roots = { libraryRoot: config.libraryRoot, configDir: path.dirname(config.file) };
  const guides = config.guides.enabled ? guideWatchFolders(roots, config.guides.include).filter((entry) => !isCovered(entry.folder)) : [];
  return [...recursive, ...guides];
}

/** Calls onChanges(files, needs) once per batch. Returns { folders, close }. */
function watchSources(config, onChanges) {
  const watched = watchedFolders(config);
  const folders = watched.map((entry) => entry.folder);
  const changed = new Set();
  let timer = null;
  const watchers = watched.map(({ folder, isRecursive }) => fs.watch(folder, { recursive: isRecursive }, (event, name) => {
    if (!name) return;
    const file = path.join(folder, name.toString());
    if (IGNORED.test(path.relative(folder, file)) || isOutput(file, config)) return;
    changed.add(file);
    clearTimeout(timer);
    timer = setTimeout(() => {
      const files = [...changed];
      changed.clear();
      onChanges(files, needsOf(files, config));
    }, BATCH_MS);
  }));
  return { folders, close: () => { clearTimeout(timer); watchers.forEach((watcher) => watcher.close()); } };
}

module.exports = { watchSources, needsOf };
