/**
 * The Mermaid chunk: the diagram library that draws ```mermaid blocks (guides and component docs).
 * It is large (about 3.4 MB in about 100 files), so it is never in the shell bundle. esbuild bundles
 * the `mermaid` package of neo-docs with code splitting: one small entry file, and the parts of each
 * diagram type load only when a page draws that type. The shell loads the entry with `import()` the
 * first time a page has a mermaid block (js/mermaid/mermaid-load.js). Same-origin modules only:
 * no eval, no inline script, so `script-src 'self'` holds.
 * - dev: data/mermaid/mermaid.js (no hash), made once and again only when the mermaid version changes;
 * - build: assets/mermaid/mermaid.<hash>.js and its parts, and `<meta name="neo-mermaid">` with the
 *   entry URL; only when a guide or a component doc has a mermaid block.
 */
const fs = require('fs');
const path = require('path');
const { MERMAID_BLOCK } = require('../../extract/markdown/render-markdown.cjs');
const { GUIDE_FILES } = require('../../extract/guides/write-guides.cjs');

const NEO_DOCS_ROOT = path.join(__dirname, '../../../..');
const MERMAID_META = 'neo-mermaid';
const DEV_FOLDER = 'mermaid';
const VERSION_FILE = '.mermaid-version';

/** The `mermaid` package of neo-docs: its ESM entry and version, or null when it is not installed. */
function mermaidPackage() {
  try {
    const packageFile = require.resolve('mermaid/package.json', { paths: [NEO_DOCS_ROOT] });
    const { version } = JSON.parse(fs.readFileSync(packageFile, 'utf8'));
    return { entry: path.join(path.dirname(packageFile), 'dist/mermaid.core.mjs'), version };
  } catch {
    return null;
  }
}

/**
 * Bundles mermaid into a folder. Returns the entry file name and the sizes.
 * @param options { esbuild, outFolder, isHashed }
 * @returns {{ entry: string, files: number, bytes: number, entryBytes: number }}
 */
function bundleMermaid({ esbuild, outFolder, isHashed }) {
  const found = mermaidPackage();
  fs.rmSync(outFolder, { recursive: true, force: true });
  const result = esbuild.buildSync({
    entryPoints: { mermaid: found.entry }, bundle: true, splitting: true, format: 'esm', minify: true, target: 'es2022',
    outdir: outFolder, entryNames: isHashed ? '[name].[hash]' : '[name]', chunkNames: 'part.[hash]',
    legalComments: 'none', charset: 'utf8', logLevel: 'silent', metafile: true,
    // The chunk hashes include the paths relative to the working folder: a fixed folder gives the same names from any cwd.
    absWorkingDir: path.dirname(found.entry),
  });
  const outputs = Object.entries(result.metafile.outputs);
  const [entryPath, entryOutput] = outputs.find(([file]) => /^mermaid(\.[A-Z0-9]+)?\.js$/.test(path.basename(file)));
  const bytes = outputs.reduce((sum, [, output]) => sum + output.bytes, 0);
  return { entry: path.basename(entryPath), files: outputs.length, bytes, entryBytes: entryOutput.bytes };
}

/** Dev: makes data/mermaid/mermaid.js when it is missing or the mermaid version changed. */
function ensureDevMermaid({ esbuild, dataDir }) {
  const found = mermaidPackage();
  if (!found) { console.log('neo-docs dev: the mermaid package is not installed (npm install in neo-docs); diagrams show as code.'); return; }
  const outFolder = path.join(dataDir, DEV_FOLDER);
  const versionFile = path.join(outFolder, VERSION_FILE);
  if (fs.existsSync(versionFile) && fs.readFileSync(versionFile, 'utf8') === found.version) return;
  const bundle = bundleMermaid({ esbuild, outFolder, isHashed: false });
  fs.writeFileSync(versionFile, found.version);
  console.log(`mermaid ${found.version}: ${bundle.files} files, ${(bundle.bytes / 1024 / 1024).toFixed(1)} MB (entry ${(bundle.entryBytes / 1024).toFixed(0)} kB), loaded only by pages with a diagram`);
}

/** True when a guide or a component doc of the extract output has a mermaid block. */
function needsMermaid(dataDir) {
  const guidesFile = path.join(dataDir, GUIDE_FILES.json);
  const guides = fs.existsSync(guidesFile) ? JSON.parse(fs.readFileSync(guidesFile, 'utf8')).guides : [];
  if (guides.some((guide) => guide.hasMermaid)) return true;
  const library = JSON.parse(fs.readFileSync(path.join(dataDir, 'library.json'), 'utf8'));
  return library.entries.some((entry) => (entry.docs || []).some((doc) => String(doc.html).includes(MERMAID_BLOCK)));
}

/**
 * Build: bundles mermaid into assets/mermaid/ and names the entry in a meta tag, when the site needs it.
 * @param html the built index.html text
 * @param options { esbuild, dataDir, outDir }
 * @returns {{ html: string, written: string[], bundle: object | null }}
 */
function addMermaid(html, { esbuild, dataDir, outDir }) {
  if (!needsMermaid(dataDir)) return { html, written: [], bundle: null };
  if (!mermaidPackage()) {
    console.log('neo-docs build: the mermaid package is not installed (npm install in neo-docs); diagrams show as code.');
    return { html, written: [], bundle: null };
  }
  const bundle = bundleMermaid({ esbuild, outFolder: path.join(outDir, 'assets/mermaid'), isHashed: true });
  const entryUrl = `assets/mermaid/${bundle.entry}`;
  console.log(`neo-docs build: mermaid chunk ${entryUrl} (${(bundle.entryBytes / 1024).toFixed(0)} kB entry, ${bundle.files} files, ${(bundle.bytes / 1024 / 1024).toFixed(1)} MB in all; loaded only by pages with a diagram)`);
  return { html: html.replace('</head>', `<meta name="${MERMAID_META}" content="${entryUrl}">\n</head>`), written: [entryUrl], bundle };
}

module.exports = { addMermaid, ensureDevMermaid, needsMermaid, bundleMermaid, MERMAID_META };
