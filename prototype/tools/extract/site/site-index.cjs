/*
 * `data/site.json` (schema 0.6.0, docs/MULTI-LIBRARY.md 5.2): the small index of a site with more than
 * one library. It names each library, its entry points, its counts and its data files, so a tool or
 * the shell starts from one small file and loads a library only when it needs it. The first library
 * is the default one (`libraries.order`, else detection order; owner decision 12.1).
 * With one library no site.json is written: today's data folder is unchanged.
 */
const path = require('path');
const { SCHEMA_VERSION } = require('../write-library.cjs');
const { GUIDE_FILES } = require('../guides/write-guides.cjs');
const { INVENTORY_FILES } = require('../inventory/write-inventory.cjs');
const { SEARCH_FILES } = require('./site-search.cjs');
const { previewGroups, previewPathsBySlug } = require('../../../../preview/tools/profiles/preview-groups.cjs');

const LIBRARY_FOLDER = 'libraries';
const toPosix = (file) => file.split(path.sep).join('/');

/** The data folder of one library, relative to the data folder. */
const libraryFolder = (slug) => `${LIBRARY_FOLDER}/${slug}`;

/** The entry points of a library with their counts: public declarations and components that import from each. */
function entryPointsOf(library, result, workspaceRoot) {
  return library.entryPoints.map((entryPoint) => ({
    importPath: entryPoint.importPath,
    entryFile: toPosix(path.relative(workspaceRoot, entryPoint.entryFile)),
    exportCount: result.inventory.entities.filter((entity) => entity.importFrom === entryPoint.importPath).length,
    componentCount: result.entries.filter((entry) => entry.kind === 'component' && entry.importFrom === entryPoint.importPath).length,
  }));
}

/** The `library` block of the library.json of a site library (5.3). */
function libraryBlock(library, workspaceRoot) {
  return {
    slug: library.slug,
    name: library.name,
    version: library.version,
    entryPoints: library.entryPoints.map((entryPoint) => ({ importPath: entryPoint.importPath, entryFile: toPosix(path.relative(workspaceRoot, entryPoint.entryFile)) })),
  };
}

/** The health counts of the inventory, for the all-libraries dashboard (7.4). */
function healthOf(inventory) {
  const totals = (inventory.stats && inventory.stats.totals) || {};
  return { public: totals.public || 0, undocumented: totals.undocumented || 0, deprecated: totals.deprecated || 0, unreferenced: totals.unreferenced || 0 };
}

function libraryRecord(library, result, workspaceRoot) {
  const folder = libraryFolder(library.slug);
  return {
    slug: library.slug,
    name: library.name,
    version: library.version,
    title: library.title,
    ...(library.description ? { description: library.description } : {}),
    root: library.root,
    ...(library.selectorPrefix ? { selectorPrefix: library.selectorPrefix } : {}),
    entryPoints: entryPointsOf(library, result, workspaceRoot),
    dependsOn: library.dependsOn,
    stats: {
      components: result.entries.filter((entry) => entry.kind === 'component').length,
      directives: result.entries.filter((entry) => entry.kind === 'directive').length,
      declarations: result.inventory.entities.length,
      guides: result.guides.length,
      ...healthOf(result.inventory),
    },
    files: {
      library: `${folder}/library.js`,
      inventory: `${folder}/${INVENTORY_FILES.script}`,
      ...(result.guides.length ? { guides: `${folder}/${GUIDE_FILES.script}` } : {}),
      search: `${folder}/${SEARCH_FILES.script}`,
    },
    ...(result.reexports.length ? { reexports: result.reexports.length } : {}),
  };
}

/**
 * @param site           the result of run-site.cjs
 * @param workspaceName  the name of the root package.json, else the workspace folder name
 */
function buildSiteIndex(site, workspaceName) {
  const { plan } = site;
  const guides = site.guides.guides;
  const previewPaths = previewPathsBySlug(previewGroups(plan.libraries, { modulesRoot: plan.modulesRoot }));
  return {
    schemaVersion: SCHEMA_VERSION,
    workspace: { name: workspaceName, detectedFrom: plan.detectedFrom },
    // `preview`: the preview folder of the library's preview group (`preview/` or `preview/<group>/`, MULTI-LIBRARY.md 6.2).
    libraries: site.libraries.map(({ library, result }) => ({ ...libraryRecord(library, result, plan.workspaceRoot), preview: previewPaths[library.slug] })),
    skipped: plan.skipped,
    guides: { count: guides.length, ...(guides.length ? { file: GUIDE_FILES.script } : {}) },
    relations: { count: site.relations.length, file: 'relations.json' },
    diagnostics: site.diagnostics,
  };
}

module.exports = { buildSiteIndex, libraryBlock, libraryFolder, LIBRARY_FOLDER };
