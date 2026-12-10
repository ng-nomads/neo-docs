/**
 * The guides in the static build. The extract writes data/guides.js (the index) and one script per
 * page in data/guides/ (extract/guides/write-guides.cjs). Here:
 * - each page becomes a hashed file, assets/guides/<folders>/<name>.<hash>.js;
 * - the index gets `pageUrls` (slug -> hashed URL), because the shell cannot guess a hash, and
 *   becomes assets/guides.<hash>.js, named in `<meta name="neo-data-guides">`;
 * - the unhashed scripts are removed from data/. data/guides.json stays for tools.
 * Images of the guides are already hashed files in data/guide-files/ (extract/guides/guide-images.cjs).
 * No guides (none found, or `guides.enabled: false`): no files and no meta tag.
 */
const fs = require('fs');
const path = require('path');
const { writeHashed } = require('./hashed-file.cjs');
const { GUIDE_FILES, guideIndex, pageFile, pageScript } = require('../../extract/guides/write-guides.cjs');

/** `<meta name content>`, with the URL escaped for an attribute. */
const metaTag = (name, url) => `<meta name="${name}" content="${url.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">`;

/** Writes every page as a hashed asset. Returns slug -> URL. */
function writePages(guides, outDir) {
  return Object.fromEntries(guides.map((guide) => {
    const relative = pageFile(guide.slug);
    const folder = path.posix.join('assets', path.posix.dirname(relative));
    return [guide.slug, writeHashed(outDir, folder, path.posix.basename(relative), pageScript(guide))];
  }));
}

/**
 * Removes the unhashed guide scripts of a build data folder (the shell reads the hashed ones).
 * Only build-site.cjs calls it, on its own output: addGuides never changes its data folder, because
 * a check can give it the dev data folder.
 */
function removeDataScripts(dataDir) {
  fs.rmSync(path.join(dataDir, GUIDE_FILES.script), { force: true });
  fs.rmSync(path.join(dataDir, GUIDE_FILES.pages), { recursive: true, force: true });
}

/**
 * @param html the built index.html text
 * @param options { dataDir, outDir }
 * @returns {{ html: string, written: string[], count: number }}
 */
function addGuides(html, { dataDir, outDir }) {
  const jsonFile = path.join(dataDir, GUIDE_FILES.json);
  if (!fs.existsSync(jsonFile)) return { html, written: [], count: 0 };
  const { guides } = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
  const pageUrls = writePages(guides, outDir);
  const index = { ...guideIndex(guides), pageUrls };
  const indexFile = writeHashed(outDir, 'assets', GUIDE_FILES.script, `window.${GUIDE_FILES.global} = ${JSON.stringify(index)};\n`);
  return {
    html: html.replace('</head>', `${metaTag(GUIDE_FILES.meta, indexFile)}\n</head>`),
    written: [indexFile, ...Object.values(pageUrls)],
    count: guides.length,
  };
}

module.exports = { removeDataScripts, addGuides };
