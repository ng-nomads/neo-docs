/**
 * The shell page of the static build. Reads the source index.html and writes the built one:
 * - the module entry (`<script type="module" src="js/main.js">`) and every module it imports
 *   become one minified, hashed file (assets/main.<hash>.js), bundled by esbuild. Only the entry
 *   is bundled, so the dev-only modules (js/dev-client/, js/stage/layout-edit/) are never in it;
 * - data scripts (`data/*.js`, classic scripts) come from the build's own data folder, hashed (assets/);
 * - lazy data files (the inventory) are hashed too and named in a meta tag (lazy-data.cjs), only
 *   when `site.dashboard` is on; off: no Dashboard link and the off meta tag (dashboard-option.cjs);
 *   the bundle analysis too, when `analyze.enabled` wrote data/bundle.js (analyze/site/bundle-data.cjs);
 * - the guides (index and pages) are hashed and the index is named in a meta tag (guides-build.cjs);
 * - the Mermaid chunk is bundled only when a page has a diagram (mermaid-chunk.cjs);
 * - the local stylesheet is bundled with its @import files, minified and hashed;
 * - remote stylesheets (shell fonts) are self-hosted (shell-fonts.cjs); preconnect links go away.
 * esbuild gives the same bytes for the same input, so the hashes change only when the code does.
 */
const fs = require('fs');
const path = require('path');
const { writeHashed } = require('./hashed-file.cjs');
const { selfHostShellFonts } = require('./shell-fonts.cjs');
const { addLazyData } = require('./lazy-data.cjs');
const { addGuides } = require('./guides-build.cjs');
const { addMermaid } = require('./mermaid-chunk.cjs');
const { withThemeHead } = require('../../theme/theme-head.cjs');
const { withDashboardOption } = require('../../site-options/dashboard-option.cjs');

const DATA_SCRIPT = /<script src="(data\/[^"]+)"><\/script>\n?/g;
const MODULE_SCRIPT = /<script type="module" src="([^"]+)"><\/script>\n?/g;

/** The data scripts, in page order, as hashed files. */
function writeDataScripts(html, { dataDir, outDir }) {
  return [...html.matchAll(DATA_SCRIPT)].map(([, src]) => writeHashed(outDir, 'assets', path.basename(src), fs.readFileSync(path.join(dataDir, path.basename(src)))));
}

/** Each module entry and its imports as one hashed file. */
function writeModuleBundles(esbuild, html, { siteRoot, outDir }) {
  return [...html.matchAll(MODULE_SCRIPT)].map(([, src]) => {
    const result = esbuild.buildSync({
      entryPoints: [path.join(siteRoot, src)], bundle: true, format: 'esm', minify: true, target: 'es2022',
      legalComments: 'none', charset: 'utf8', write: false, logLevel: 'silent',
    });
    return writeHashed(outDir, 'assets', path.basename(src), result.outputFiles[0].contents);
  });
}

function bundleStyles(esbuild, href, { siteRoot, outDir }) {
  const result = esbuild.buildSync({ entryPoints: [path.join(siteRoot, href)], bundle: true, minify: true, write: false, logLevel: 'silent' });
  return writeHashed(outDir, 'assets', path.basename(href), result.outputFiles[0].contents);
}

/**
 * @param options { esbuild, siteRoot, dataDir, outDir, cacheDir, theme, dashboard } (`theme`: config.theme,
 *   goes into the head; `dashboard`: config.dashboard)
 * @returns the written files (relative to outDir)
 */
async function bundleShell(options) {
  const { esbuild, siteRoot, outDir } = options;
  const isDashboardOn = options.dashboard !== false;
  let html = withDashboardOption(withThemeHead(fs.readFileSync(path.join(siteRoot, 'index.html'), 'utf8'), options.theme), isDashboardOn);
  const remoteSheets = [...html.matchAll(/<link href="(https?:\/\/[^"]+)" rel="stylesheet">\n?/g)].map((match) => match[1]);
  const fontsCss = await selfHostShellFonts(remoteSheets, options);
  html = html.replace(/<link rel="preconnect"[^>]*>\n?/g, '').replace(/<link href="https?:\/\/[^"]+" rel="stylesheet">\n?/g, '');
  const written = fontsCss ? [fontsCss] : [];
  html = html.replace(/<link rel="stylesheet" href="([^":]+)">/g, (tag, href) => {
    const file = bundleStyles(esbuild, href, options);
    written.push(file);
    return `${fontsCss ? `<link rel="stylesheet" href="${fontsCss}">\n` : ''}<link rel="stylesheet" href="${file}">`;
  });
  const dataFiles = writeDataScripts(html, options);
  const moduleFiles = writeModuleBundles(esbuild, html, options);
  written.push(...dataFiles, ...moduleFiles);
  const tags = [...dataFiles.map((file) => `<script src="${file}"></script>`), ...moduleFiles.map((file) => `<script type="module" src="${file}"></script>`)];
  html = html.replace(DATA_SCRIPT, '').replace(MODULE_SCRIPT, '').replace('</body>', `${tags.join('\n')}\n</body>`);
  const lazy = addLazyData(html, { ...options, isDashboardOn });
  const guides = addGuides(lazy.html, options);
  const mermaid = addMermaid(guides.html, options);
  fs.writeFileSync(path.join(outDir, 'index.html'), mermaid.html);
  return [...written, ...lazy.written, ...guides.written, ...mermaid.written];
}

module.exports = { bundleShell };
