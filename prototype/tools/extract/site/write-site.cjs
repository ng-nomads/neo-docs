/*
 * Writes the data folder of a site with more than one library (docs/MULTI-LIBRARY.md 5.1):
 *   site.json, site.js            the index (site-index.cjs); site.js sets `window.NEO_SITE`
 *   relations.json                the cross-library edges, with site ids at both ends
 *   guides.json, guides.js, guides/   the workspace guides
 *   libraries/<slug>/             library.json/.js, inventory.json/.js, guides.json/.js, guides/ and
 *                                 search.js (site-search.cjs) of each library
 * library.js in the data folder is the site index too (`window.NEO_SITE`): index.html loads it, and
 * the shell then loads the library of the address (js/libraries/boot/). The default library (the
 * first one) is still written as library.json and inventory.json/.js in the data folder, for the
 * preview and quality tools of today (until they read site.json). Only re-extracted libraries are
 * written; the index and the relations only when their text changes.
 */
const fs = require('fs');
const path = require('path');
const { writeLibrary } = require('../write-library.cjs');
const { writeInventory } = require('../inventory/write-inventory.cjs');
const { countKinds } = require('../inventory/count-inventory.cjs');
const { writeGuides } = require('../guides/write-guides.cjs');
const { writeIfChanged } = require('../../../../preview/tools/generate/write-if-changed.cjs');
const { buildSiteIndex, libraryBlock, libraryFolder } = require('./site-index.cjs');
const { searchScript, relationNodes, SEARCH_FILES } = require('./site-search.cjs');
const { extractTimer: timer } = require('../../profile/phase-timer.cjs');

const SITE_FILES = { json: 'site.json', script: 'site.js', global: 'NEO_SITE', relations: 'relations.json' };

/** The name of the workspace: the root package.json name, else the folder name. */
function workspaceNameOf(workspaceRoot) {
  const file = path.join(workspaceRoot, 'package.json');
  const name = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).name : null;
  return name || path.basename(workspaceRoot);
}

/** library.json and inventory.json of one library into one folder. */
function writeLibraryFiles(folder, library, result, workspaceRoot) {
  const extraStats = { kinds: countKinds(result.inventory.entities), guides: result.guides.length };
  const siteFields = { library: libraryBlock(library, workspaceRoot), reexports: result.reexports };
  writeLibrary(folder, result.packageJson, result.entries, result.gaps, result.examples, result.groups, extraStats, siteFields);
  writeInventory(folder, result.inventory);
}

/** The site index as a classic script: site.js, and library.js (the data script of index.html). */
function writeSiteScripts(outputDir, index) {
  const script = `window.${SITE_FILES.global} = ${JSON.stringify(index)};\n`;
  writeIfChanged(path.join(outputDir, SITE_FILES.script), script);
  writeIfChanged(path.join(outputDir, 'library.js'), script);
}

/**
 * @param outputDir the data folder
 * @param site      the result of run-site.cjs
 */
function writeSite(outputDir, site) {
  const { workspaceRoot } = site.plan;
  const extracted = new Set(site.extracted);
  const defaultLibrary = site.libraries[0].library;
  site.libraries.filter(({ library }) => extracted.has(library.slug)).forEach(({ library, result }) => {
    const folder = path.join(outputDir, libraryFolder(library.slug));
    timer.measure('write library', () => writeLibraryFiles(folder, library, result, workspaceRoot));
    timer.measure('write guides', () => writeGuides(folder, result.guides));
    writeIfChanged(path.join(folder, SEARCH_FILES.script), searchScript(library.slug, result.entries));
    if (library === defaultLibrary) timer.measure('write library', () => writeLibraryFiles(outputDir, library, result, workspaceRoot));
  });
  timer.measure('write guides', () => writeGuides(outputDir, site.guides.guides));
  const index = buildSiteIndex(site, workspaceNameOf(workspaceRoot));
  writeIfChanged(path.join(outputDir, SITE_FILES.json), JSON.stringify(index, null, 1));
  writeSiteScripts(outputDir, index);
  const relations = { schemaVersion: index.schemaVersion, edges: site.relations, nodes: relationNodes(site, site.relations) };
  writeIfChanged(path.join(outputDir, SITE_FILES.relations), JSON.stringify(relations, null, 1));
  console.log(`site: ${index.libraries.length} libraries (${index.libraries.map((library) => library.slug).join(', ')}), ${site.relations.length} cross-library edges, extracted: ${site.extracted.join(', ')}`);
  site.diagnostics.forEach((diagnostic) => console.log(`  ${diagnostic.level}: ${diagnostic.message}`));
  return index;
}

module.exports = { writeSite, SITE_FILES };
