/**
 * `neo-docs build --split` (docs/MULTI-LIBRARY.md 8.3; owner decision 12.3): one complete site per
 * library in `<out>/<slug>/`. The extract runs once for all libraries (one program, so the edges to
 * other libraries are known). Then each site gets the data of its own library in the data folder of
 * one library (library.js, inventory.js, guides.js and their .json files, as today), and a site index
 * with that library only:
 *   site.json  { ..., split: true, libraries: [<this library>], otherLibraries: [{ slug, name, version,
 *               title, url: "../<slug>/" }], relations: { count, file } }
 * A link to another library is relative: `../<slug>/` is the site of that library next to this one.
 * relations.json keeps the edges that start or end in this library.
 */
const fs = require('fs');
const path = require('path');
const { SITE_FILES } = require('../../../extract/site/write-site.cjs');

const LIBRARY_PREFIX = /^libraries\/[^/]+\//;

/** The relative URL of the split site of another library. */
const splitUrlOf = (slug) => `../${slug}/`;

function copyFolder(source, target) {
  if (!fs.existsSync(source)) return;
  fs.cpSync(source, target, { recursive: true });
}

/**
 * The site index of one split site.
 * @param site the site.json of all libraries
 * @param slug the library of this site
 * @param relationCount the edges kept for this site
 */
function splitIndexOf(site, slug, relationCount) {
  const library = site.libraries.find((item) => item.slug === slug);
  const files = Object.fromEntries(Object.entries(library.files || {}).map(([key, file]) => [key, file.replace(LIBRARY_PREFIX, '')]));
  return {
    ...site,
    split: true,
    libraries: [{ ...library, files, preview: 'preview/' }],
    otherLibraries: site.libraries.filter((item) => item.slug !== slug).map((item) => ({ slug: item.slug, name: item.name, version: item.version, title: item.title, url: splitUrlOf(item.slug) })),
    guides: { count: library.stats.guides, ...(files.guides ? { file: files.guides } : {}) },
    relations: { count: relationCount, file: SITE_FILES.relations },
  };
}

/**
 * Writes the data folder of one split site from the data folder of all libraries.
 * @param options { stagingDir (data of all libraries), dataDir (data of this site), slug }
 * @returns the site index of this site
 */
function writeSplitData({ stagingDir, dataDir, slug }) {
  const site = JSON.parse(fs.readFileSync(path.join(stagingDir, SITE_FILES.json), 'utf8'));
  if (!site.libraries.some((library) => library.slug === slug)) throw new Error(`--split: no data for the library ${slug}.`);
  fs.mkdirSync(dataDir, { recursive: true });
  copyFolder(path.join(stagingDir, 'libraries', slug), dataDir);
  copyFolder(path.join(stagingDir, 'guide-files'), path.join(dataDir, 'guide-files'));
  const relationsFile = path.join(stagingDir, SITE_FILES.relations);
  const all = fs.existsSync(relationsFile) ? JSON.parse(fs.readFileSync(relationsFile, 'utf8')) : { schemaVersion: site.schemaVersion, edges: [] };
  const edges = all.edges.filter((edge) => [edge.from, edge.to].some((id) => String(id).startsWith(`${slug}/`)));
  fs.writeFileSync(path.join(dataDir, SITE_FILES.relations), JSON.stringify({ schemaVersion: all.schemaVersion, edges }, null, 1));
  const index = splitIndexOf(site, slug, edges.length);
  fs.writeFileSync(path.join(dataDir, SITE_FILES.json), JSON.stringify(index, null, 1));
  fs.writeFileSync(path.join(dataDir, SITE_FILES.script), `window.${SITE_FILES.global} = ${JSON.stringify(index)};\n`);
  return index;
}

module.exports = { writeSplitData, splitIndexOf, splitUrlOf };
