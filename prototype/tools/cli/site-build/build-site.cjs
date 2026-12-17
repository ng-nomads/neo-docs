/**
 * `neo-docs build`: one static site folder that any static host can serve.
 * 1. extraction into <out>/data (library.json and inventory.json for tools, library.js and the lazy
 *    inventory.js for the shell; both scripts end up hashed in assets/), with the
 *    quality results of quality.reports (from CI) or the last cache. It never runs lint or tests;
 * 2. the preview (production of tools/build-preview.cjs: scripts inline and minified, fonts
 *    self-hosted), with its own Angular output folder, so a running `neo-docs dev` is not touched;
 * 3. the shell: minified, content-hashed assets (bundle-shell.cjs), self-hosted shell fonts;
 * 4. the files for AI tools: llms.txt, llms-full.txt and llms/ (tools/llms/), unless `site.llms` is false;
 * 5. `_headers` (Netlify, Cloudflare Pages): long cache for hashed files, CORS for preview/.
 * With `analyze.enabled: true` it also runs the bundle analysis of the app (analyze/site/bundle-data.cjs).
 * Then it checks the output: no dev client, no event stream, no layout editor, no font host, and
 * no folder of the build machine (home, workspace root, library roots, tmp: machine-folders.cjs).
 * More than one library (config forms B and C): one preview build per preview group in its own
 * workspace (preview/tools/workspace/), and the data files of each library hashed (libraries/).
 * `--split` (one site per library) and `--cache` are in libraries/build-libraries.cjs.
 */
const fs = require('fs');
const path = require('path');
const { readConfig, HOME, FONT_CACHE, ROOT } = require('../../../../preview/tools/read-config.cjs');
const { requireTool } = require('../../install/load-module.cjs');
const { buildPreview } = require('../../../../preview/tools/build-preview.cjs');
const { listFiles } = require('../../../../preview/tools/generate/write-if-changed.cjs');
const { libraryRootsOf } = require('../../../../preview/tools/strip-paths.cjs');
const { findMachineFolders } = require('./machine-folders.cjs');
const { runExtraction } = require('../library-steps.cjs');
const { removeDataScripts } = require('./guides-build.cjs');
const { bundleShell } = require('./bundle-shell.cjs');
const { writeHashed } = require('./hashed-file.cjs');
const { lazyDataFiles } = require('./lazy-data.cjs');
const { addLibraryFiles } = require('./libraries/library-files.cjs');
const { createPhaseTimer } = require('../../profile/phase-timer.cjs');
const { writeLlmsFiles } = require('../../llms/llms-files.cjs');
const { addBuildBundle } = require('../../analyze/site/bundle-data.cjs');
const { buildGroups, hashGroupStyles } = require('../../../../preview/tools/workspace/build-workspace.cjs');
const { groupOutput } = require('../../../../preview/tools/profiles/preview-groups.cjs');

const BUILD_MARK = '.neo-docs-build';
const BUILD_DIST = path.join(HOME, '.cache/build-dist');
/** Dev-only code: the dev client and the layout editor (js/stage/layout-edit/ with its arrow handles, never in index.html). */
const FORBIDDEN = [/__neo-docs/, /EventSource/, /layout-edit/, /wire-grip/, /data-act="edit-layout"/, /fonts\.googleapis\.com/, /fonts\.gstatic\.com/];
const HEADERS = `# Cache and CORS rules for hosts that read _headers (Netlify, Cloudflare Pages).
# Hashed files never change. preview/ needs CORS for the sandboxed preview (PLAN.md 5.1).
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/preview/fonts/*
  Cache-Control: public, max-age=31536000, immutable
  Access-Control-Allow-Origin: *
/preview/*
  Access-Control-Allow-Origin: *
/llms/*
  Content-Type: text/plain; charset=utf-8
/index.html
  Cache-Control: no-cache
`;

/** Empties the output folder, but only a folder that a build made (or a new or empty one). */
function resetOutput(outDir) {
  if (fs.existsSync(outDir) && fs.readdirSync(outDir).length && !fs.existsSync(path.join(outDir, BUILD_MARK))) {
    throw new Error(`${outDir} is not a neo-docs build folder. Pick a new or empty folder.`);
  }
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, BUILD_MARK), 'Made by neo-docs build. The next build empties this folder.\n');
}

/** preview/styles.css -> preview/styles.<hash>.css, and the preview page links the new name. */
function hashPreviewStyles(outDir) {
  const preview = path.join(outDir, 'preview');
  const indexFile = path.join(preview, 'index.html');
  let html = fs.readFileSync(indexFile, 'utf8');
  for (const name of fs.readdirSync(preview).filter((file) => file.endsWith('.css'))) {
    const hashed = writeHashed(preview, '.', name, fs.readFileSync(path.join(preview, name)));
    fs.rmSync(path.join(preview, name));
    html = html.split(`href="${name}"`).join(`href="${hashed}"`);
  }
  fs.writeFileSync(indexFile, html);
}

/**
 * Guide text: sanitized markdown HTML (no script, link or style tag can be in it), so a URL in it is
 * text for the reader, not code that loads. The trial README names the Google Fonts URLs, for example.
 */
const GUIDE_TEXT = /^(data\/guides\.json|assets\/guides\.[0-9a-f]{10}\.js|assets\/guides\/.*\.js|data\/libraries\/[^/]+\/guides\.json|assets\/libraries\/[^/]+\/guides(\.[0-9a-f]{10}\.js|\/.*\.js))$/;

/** Text files of the output that name a dev or remote thing. */
function findForbidden(outDir) {
  return listFiles(outDir).filter((file) => /\.(html|js|css|json)$/.test(file) && !GUIDE_TEXT.test(file.split(path.sep).join('/'))).flatMap((file) => {
    const text = fs.readFileSync(path.join(outDir, file), 'utf8');
    return FORBIDDEN.filter((pattern) => pattern.test(text)).map((pattern) => `${file}: ${pattern.source}`);
  });
}

/** Text files of the output that hold the home folder, the workspace root, a library root or the tmp folder of this machine. */
function findMachinePaths(outDir) {
  return findMachineFolders(outDir, [ROOT, process.cwd(), HOME, ...libraryRootsOf(readConfig())]);
}

/** The data files of a build: its own data folder, so a running `neo-docs dev` is not touched. */
const overridesOf = (dataDir) => ({ data: path.join(dataDir, 'library.json'), sidecarData: path.join(dataDir, 'sidecars.js'), layoutData: path.join(dataDir, 'layout.js') });

/** The preview of the site: preview/ (one library), or one build per preview group (more than one). */
async function buildSitePreview(config, { outDir, timer, slugs, variant }) {
  const outputPath = path.join(outDir, 'preview');
  if (!config.isMultiLibrary) {
    await timer.measure('preview', () => buildPreview({ overrides: overridesOf(path.join(outDir, 'data')), distDir: BUILD_DIST, outputPath, timer }));
    hashPreviewStyles(outDir);
    return;
  }
  const groups = await timer.measure('preview', () => buildGroups(config, { outputPath, slugs, variant, timer }));
  groups.forEach((group) => hashGroupStyles(groupOutput(outputPath, group), writeHashed));
}

/** esbuild for the shell bundle: the neo-docs dependency, else the project's copy (install/load-module.cjs). */
const esbuildOf = (config) => requireTool('esbuild', config.isMultiLibrary ? config.libraryPlan().modulesRoot : config.libraryRoot);

/**
 * The steps after the extract: preview, shell, data clean-up, `_headers`, output check.
 * @param config  the config with the data overrides of this site
 * @param options { siteRoot, outDir, timer, slugs (preview libraries), variant (preview workspace) }
 * @returns the hashed shell and data assets
 */
async function finishSite(config, { siteRoot, outDir, timer, slugs = null, variant = '' }) {
  const dataDir = path.join(outDir, 'data');
  await buildSitePreview(config, { outDir, timer, slugs, variant });
  if (config.llms) timer.measure('files for AI tools (llms)', () => writeLlmsFiles(dataDir, outDir, { projectRoot: config.libraryRoot }));
  const libraryFiles = timer.measure('library data files (hashes)', () => addLibraryFiles({ dataDir, outDir }));
  const esbuild = esbuildOf(config);
  await timer.measure('bundle analysis (analyze.enabled)', () => addBuildBundle(config, dataDir));
  const assets = await timer.measure('shell bundle (esbuild, fonts, hashes)', () => bundleShell({ esbuild, siteRoot, dataDir, outDir, cacheDir: FONT_CACHE, theme: config.theme, dashboard: config.dashboard }));
  fs.rmSync(path.join(dataDir, 'library.js'));
  fs.rmSync(path.join(dataDir, 'sidecars.js'));
  fs.rmSync(path.join(dataDir, 'layout.js'));
  lazyDataFiles().forEach((file) => fs.rmSync(path.join(dataDir, file), { force: true }));
  removeDataScripts(dataDir);
  if (!config.dashboard) fs.rmSync(path.join(dataDir, 'inventory.json'), { force: true });
  fs.writeFileSync(path.join(outDir, '_headers'), HEADERS);
  const forbidden = timer.measure('output check (no dev code)', () => findForbidden(outDir));
  if (forbidden.length) throw new Error(`the build output names dev or remote code:\n  ${forbidden.join('\n  ')}`);
  const leaks = timer.measure('output check (no machine paths)', () => findMachinePaths(outDir));
  if (leaks.length) throw new Error(`the build output names a folder of the build machine (it would publish the home folder or runner path):\n  ${leaks.join('\n  ')}`);
  return [...libraryFiles, ...assets];
}

/** Extract into <outDir>/data with the build overrides. Prints the errors. Returns the config of the site. */
async function extractSite(config, { outDir, timer, libraryFilter = config.libraryFilter }) {
  const siteConfig = { ...config, ...overridesOf(path.join(outDir, 'data')), libraryFilter };
  const problems = await runExtraction(siteConfig, { isBuild: true, timer });
  problems.filter((problem) => problem.level === 'error').forEach((problem) => console.log(`  ${problem.file}:${problem.line}: error: ${problem.message}`));
  return siteConfig;
}

/** One site of the config's libraries (after `--library`) into outDir. */
async function buildSite({ siteRoot, outDir }) {
  const started = Date.now();
  const timer = createPhaseTimer('build');
  const config = readConfig();
  resetOutput(outDir);
  const siteConfig = await extractSite(config, { outDir, timer });
  const assets = await finishSite(siteConfig, { siteRoot, outDir, timer });
  console.log(`neo-docs build: ${outDir} in ${((Date.now() - started) / 1000).toFixed(1)} s; ${assets.length} hashed shell assets; no dev code, no remote fonts.`);
  timer.print();
  return { outDir, assets };
}

module.exports = { buildSite, findForbidden, findMachinePaths, finishSite, extractSite, resetOutput, overridesOf, BUILD_MARK };
