/**
 * The data files of each library in the static build of a site with more than one library
 * (docs/MULTI-LIBRARY.md 5.1, 8.3). site.json names the files of each library (`files`: library,
 * inventory, guides, search, ... relative to the data folder). The shell loads them only when it needs
 * them, and it cannot guess a content hash. So here:
 * - each file becomes a hashed asset: assets/libraries/<slug>/<name>.<hash>.js;
 * - the guides index of a library gets `pageUrls` (slug -> hashed URL of each page), as the workspace
 *   guides do (guides-build.cjs);
 * - site.js (and data/library.js, which is the same site index on a site with more than one library)
 *   gets the hashed URLs in `files` (`assets/...`: the shell uses a URL that starts with `assets/` as
 *   it is, core/site-scope.js `dataUrl`); site.json keeps `files` for tools and gets `fileUrls`;
 * - the unhashed scripts are removed from data/libraries/<slug>/; the .json files stay for tools.
 * One library (no site.json): nothing changes.
 */
const fs = require('fs');
const path = require('path');
const { writeHashed } = require('../hashed-file.cjs');
const { GUIDE_FILES, guideIndex, pageFile, pageScript } = require('../../../extract/guides/write-guides.cjs');
const { SITE_FILES } = require('../../../extract/site/write-site.cjs');

const toPosix = (file) => file.split(path.sep).join('/');

/** The guides index of one library with hashed pages. Returns its hashed URL. */
function writeLibraryGuides(outDir, folder, slug, indexFile) {
  const jsonFile = path.join(path.dirname(indexFile), GUIDE_FILES.json);
  if (!fs.existsSync(jsonFile)) return writeHashed(outDir, folder, path.basename(indexFile), fs.readFileSync(indexFile));
  const { guides } = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
  const pageUrls = Object.fromEntries(guides.map((guide) => {
    const relative = pageFile(guide.slug);
    return [guide.slug, writeHashed(outDir, path.posix.join(folder, path.posix.dirname(relative)), path.posix.basename(relative), pageScript(guide))];
  }));
  const index = { ...guideIndex(guides), pageUrls };
  return writeHashed(outDir, folder, GUIDE_FILES.script, `window.${GUIDE_FILES.global} = ${JSON.stringify(index)};\n`);
}

/** Scripts in the data folder itself that build-site.cjs removes (the one-library layout of a split site). */
const BUILD_SITE_REMOVES = new Set(['library.js', GUIDE_FILES.script, 'inventory.js']);

/** Removes the unhashed scripts that were hashed: the files, and the guide pages of a library folder. */
function removeHashedSources(dataDir, sources) {
  sources.filter((file) => path.dirname(file) !== dataDir || !BUILD_SITE_REMOVES.has(path.basename(file))).forEach((file) => fs.rmSync(file, { force: true }));
  new Set(sources.map((file) => path.dirname(file))).forEach((folder) => {
    if (folder !== dataDir) fs.rmSync(path.join(folder, GUIDE_FILES.pages), { recursive: true, force: true });
  });
}

/**
 * @param options { dataDir, outDir }
 * @returns the written files (relative to outDir); none when the data folder has no site.json
 */
function addLibraryFiles({ dataDir, outDir }) {
  const siteFile = path.join(dataDir, SITE_FILES.json);
  if (!fs.existsSync(siteFile)) return [];
  const site = JSON.parse(fs.readFileSync(siteFile, 'utf8'));
  const written = [];
  const sources = [];
  site.libraries.forEach((library) => {
    const folder = `assets/libraries/${library.slug}`;
    library.fileUrls = Object.fromEntries(Object.entries(library.files || {}).filter(([, file]) => fs.existsSync(path.join(dataDir, file))).map(([key, file]) => {
      const source = path.join(dataDir, file);
      sources.push(source);
      const url = key === 'guides' ? writeLibraryGuides(outDir, folder, library.slug, source) : writeHashed(outDir, folder, path.basename(file), fs.readFileSync(source));
      written.push(url);
      return [key, url];
    }));
  });
  fs.writeFileSync(siteFile, JSON.stringify(site, null, 1));
  const shellSite = { ...site, libraries: site.libraries.map(({ fileUrls, ...library }) => ({ ...library, files: { ...library.files, ...fileUrls } })) };
  const shellScript = `window.${SITE_FILES.global} = ${JSON.stringify(shellSite)};\n`;
  const siteScript = path.join(dataDir, SITE_FILES.script);
  const indexScript = path.join(dataDir, 'library.js');
  if (fs.existsSync(indexScript) && fs.readFileSync(indexScript, 'utf8') === fs.readFileSync(siteScript, 'utf8')) fs.writeFileSync(indexScript, shellScript);
  fs.writeFileSync(siteScript, shellScript);
  removeHashedSources(dataDir, sources);
  return written.map(toPosix);
}

module.exports = { addLibraryFiles };
