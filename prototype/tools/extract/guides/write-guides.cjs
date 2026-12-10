/**
 * Writes the guides next to library.json:
 *   data/guides.json         for tools (and the AI access): every guide with its HTML;
 *   data/guides.js           for the shell: `window.NEO_GUIDES = { count, groups, guides }`, the
 *                            index with no HTML (titles, groups, summaries, headings). The shell
 *                            loads it when it needs it (the Guides menu, a guide route, the search);
 *   data/guides/<slug>.js    one page each: `window.NEO_GUIDE_PAGES["<slug>"] = { html }`. The
 *                            shell loads a page when it opens it.
 * None of them is a <script> in index.html. The static build hashes them into assets/ and names
 * the index in `<meta name="neo-data-guides">`; the index then has the hashed page URLs
 * (site-build/guides-build.cjs). In dev the shell falls back to `data/guides.js`.
 * With `guides.enabled: false` (or no guide) the files are removed. A file with the same text is not
 * written again, and a page of a removed guide is removed (the dev extract runs on every save).
 */
const fs = require('fs');
const path = require('path');
const { groupsOf } = require('./build-guides.cjs');
const { writeIfChanged, writeFolder } = require('../../../../preview/tools/generate/write-if-changed.cjs');

const GUIDE_FILES = {
  json: 'guides.json',
  script: 'guides.js',
  pages: 'guides',
  global: 'NEO_GUIDES',
  pageGlobal: 'NEO_GUIDE_PAGES',
  meta: 'neo-data-guides',
};
const SCHEMA_VERSION = '0.1.0';

/** The index of the shell: every field but the HTML. */
function guideIndex(guides) {
  return {
    schemaVersion: SCHEMA_VERSION,
    count: guides.length,
    groups: groupsOf(guides),
    guides: guides.map(({ html, ...fields }) => fields),
  };
}

/** The script of one page. JSON is valid JavaScript; `</script>` cannot occur in a script file. */
function pageScript(guide) {
  const global = `window.${GUIDE_FILES.pageGlobal}`;
  return `${global} = ${global} || {};\n${global}[${JSON.stringify(guide.slug)}] = ${JSON.stringify({ html: guide.html })};\n`;
}

/** The file of a page, relative to the data folder. */
const pageFile = (slug) => `${GUIDE_FILES.pages}/${slug}.js`;

/** Removes the guide files of the last run. */
function removeGuideFiles(outputDir) {
  [GUIDE_FILES.json, GUIDE_FILES.script].forEach((name) => fs.rmSync(path.join(outputDir, name), { force: true }));
  fs.rmSync(path.join(outputDir, GUIDE_FILES.pages), { recursive: true, force: true });
}

/**
 * @param {string} outputDir the data folder
 * @param guides the sorted guides of build-guides.cjs
 */
function writeGuides(outputDir, guides) {
  if (!guides.length) {
    removeGuideFiles(outputDir);
    return;
  }
  const index = guideIndex(guides);
  writeIfChanged(path.join(outputDir, GUIDE_FILES.json), JSON.stringify({ ...index, guides }, null, 1));
  writeIfChanged(path.join(outputDir, GUIDE_FILES.script), `window.${GUIDE_FILES.global} = ${JSON.stringify(index)};\n`);
  const pages = Object.fromEntries(guides.map((guide) => [path.relative(GUIDE_FILES.pages, pageFile(guide.slug)), pageScript(guide)]));
  writeFolder(path.join(outputDir, GUIDE_FILES.pages), pages);
  const groups = index.groups.map((group) => `${group.path.join(' / ')} ${group.slugs.length}`).join(', ');
  console.log(`guides: ${guides.length} (${groups})`);
}

module.exports = { writeGuides, guideIndex, pageFile, pageScript, GUIDE_FILES };
