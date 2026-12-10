/**
 * Copies the build (preview/dist) to the output folder and puts the JavaScript inside index.html.
 * Why inline: the preview runs in a sandboxed iframe with an opaque origin. The browser fetches module
 * scripts from there in CORS mode, and a plain static server (such as python http.server) sends no
 * Access-Control-Allow-Origin header, so `<script type="module" src>` is blocked. An inline module
 * script needs no fetch. The build has no lazy chunks (no dynamic import), so this is complete.
 * Stylesheets and images load without CORS, so they stay as files.
 * The build is in development mode, so the error cards show Angular's full messages (production mode
 * removes them). This step minifies it (keepNames: class names stay readable in errors).
 * The output is updated in place: changed files are written, stale files removed, and index.html is
 * replaced last in one rename. So a frame that loads during a dev rebuild gets the old or the new
 * preview, never half of one. An index.html with the same text is not written again.
 * The minified code is kept per script and content hash: in `neo-docs dev` a rebuild that gives the
 * same script (a comment or a whitespace edit) does not minify the 8 MB again (about 0.4 s).
 * Last, the folders of the build machine are removed from all text (strip-paths.cjs): no home folder or project name in a published site.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');
const { listFiles, writeIfChanged } = require('./generate/write-if-changed.cjs');
const { pathRoots, stripPaths, libraryRootsOf, TEXT_FILE } = require('./strip-paths.cjs');
const { readConfig, ROOT, HOME, CACHE } = require('./read-config.cjs');

const DIST = path.join(__dirname, '../dist');
const SKIPPED = new Set(['index.html', 'prerendered-routes.json']);
const MINIFY_OPTIONS = { minify: true, keepNames: true, format: 'esm', target: 'es2022', legalComments: 'none' };
const minifiedScripts = new Map();

/** esbuild minify of one script, kept by file name and content hash. */
function minifyOnce(file, built) {
  const hash = crypto.createHash('sha256').update(built).digest('hex');
  const kept = minifiedScripts.get(file);
  if (kept && kept.hash === hash) return kept.code;
  const { code } = esbuild.transformSync(built, MINIFY_OPTIONS);
  minifiedScripts.set(file, { hash, code });
  return code;
}

/** The output folder must be a preview output (or new, or empty): this step removes files in it. */
function checkOutput(outputPath) {
  if (!fs.existsSync(outputPath)) return;
  const isPreview = fs.existsSync(path.join(outputPath, 'index.html')) || !fs.readdirSync(outputPath).length;
  if (!isPreview) throw new Error(`inline-scripts: ${outputPath} is not a preview output. Pick an empty folder.`);
}

/** A file of the build: text files without the build machine folders, other files as they are. */
function fileText(distDir, file, roots) {
  const content = fs.readFileSync(path.join(distDir, file));
  return TEXT_FILE.test(file) ? Buffer.from(stripPaths(content.toString('utf8'), roots)) : content;
}

function inlinedHtml(distDir, isMinified, roots) {
  let html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8').replace(/<link rel="modulepreload"[^>]*>/g, '');
  html = stripPaths(html, roots);
  return html.replace(/<script src="([^"]+\.js)" type="module"><\/script>/g, (tag, file) => {
    const built = fs.readFileSync(path.join(distDir, file), 'utf8');
    const code = isMinified ? minifyOnce(file, built) : built;
    return `<script type="module">\n${stripPaths(code, roots).replace(/<\/script/gi, '<\\/script')}\n</script>`;
  });
}

/**
 * @param outputPath the preview folder of the site
 * @param options.distDir the Angular output (default preview/dist)
 * @param options.isMinified false in `neo-docs dev`, so a rebuild is quicker
 * @param options.keepFolders sub-folders of the output that another build writes (the preview groups
 *   of more than one library, preview/<name>/): their files are not removed
 * @param options.previewFolders the Angular workspace folders of this build (written as `<preview>/` in the output)
 */
function inlineScripts(outputPath, { distDir = DIST, isMinified = true, keepFolders = [], previewFolders = [] } = {}) {
  const chunks = fs.readdirSync(distDir).filter((name) => /^chunk-.*\.js$/.test(name));
  if (chunks.length) throw new Error(`inline-scripts: the build has lazy chunks (${chunks.join(', ')}). Remove the dynamic import that makes them.`);
  checkOutput(outputPath);
  const roots = pathRoots({ libraryRoots: libraryRootsOf(readConfig()), previewRoots: [...previewFolders, HOME], otherRoots: [ROOT, CACHE] });
  const html = inlinedHtml(distDir, isMinified, roots);
  const files = listFiles(distDir).filter((file) => !SKIPPED.has(file) && !/^[^/\\]+\.js$/.test(file));
  const wanted = new Set([...files, 'index.html']);
  const isKept = (file) => keepFolders.some((folder) => file.startsWith(`${folder}${path.sep}`));
  listFiles(outputPath).filter((file) => !wanted.has(file) && !isKept(file)).forEach((file) => fs.rmSync(path.join(outputPath, file)));
  files.forEach((file) => writeIfChanged(path.join(outputPath, file), fileText(distDir, file, roots)));
  const indexFile = path.join(outputPath, 'index.html');
  const isSame = fs.existsSync(indexFile) && fs.readFileSync(indexFile, 'utf8') === html;
  if (!isSame) {
    fs.writeFileSync(`${indexFile}.next`, html);
    fs.renameSync(`${indexFile}.next`, indexFile);
  }
  const size = (fs.statSync(indexFile).size / 1024 / 1024).toFixed(2);
  console.log(`inline-scripts: ${indexFile} is ${size} MB with the scripts inline.`);
  return indexFile;
}

module.exports = { inlineScripts };
