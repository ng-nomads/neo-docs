/*
 * The extract of a site with more than one library (docs/MULTI-LIBRARY.md 5, 9): ONE TypeScript program
 * for all libraries (site-program.cjs), then per library today's extract (run-extract.cjs
 * extractOneLibrary) and inventory, with the ids of the other libraries for cross-library edges
 * (site-links.cjs). Nothing is written here: write-site.cjs writes the data folder.
 * In `neo-docs dev` the worker gives a session (site-session.cjs): only the changed library is
 * extracted again, and the libraries that use it when its export hash changes.
 */
const path = require('path');
const { extractOneLibrary } = require('../run-extract.cjs');
const { libraryView } = require('../program/load-program.cjs');
const { listExports } = require('../program/read-public-api.cjs');
const { findInventory, finishInventory } = require('../inventory/build-inventory.cjs');
const { readGuidesConfig } = require('../guides/guides-config.cjs');
const { buildGuides } = require('../guides/build-guides.cjs');
const { clearImages } = require('../guides/guide-images.cjs');
const { createMarkdownRenderer } = require('../markdown/render-markdown.cjs');
const { openSiteProgram, addImportedLibraries, extractOrder, dependentsOf } = require('./site-program.cjs');
const { indexDeclarations, foreignView, crossRefsOf, reexportsOf, siteRelations, selectorCollisions } = require('./site-links.cjs');
const { extractTimer: timer } = require('../../profile/phase-timer.cjs');

/** The entries and exports of the libraries that `library` uses: the scope of its examples (5.5). */
function scopeOf(library, resultOf, context, publicApi) {
  const used = library.dependsOn.map((slug) => context.libraries.find((other) => other.slug === slug)).filter(Boolean);
  return {
    entries: used.flatMap((other) => (resultOf(other.slug) || { entries: [] }).entries.filter((entry) => entry.isPublic)),
    exports: used.flatMap((other) => listExports(context, publicApi, other)),
  };
}

/** The workspace guides: the top-level `guides`, relative to the workspace root, with every library root left out (3.3). */
function workspaceGuides(plan, common) {
  const rules = readGuidesConfig(common.raw.guides);
  const libraryRoots = plan.libraries.map((library) => `${library.root}/**`).filter((pattern) => pattern !== '/**');
  const { renderMarkdown } = createMarkdownRenderer(common.repoRoot);
  return timer.measure('guides', () => buildGuides({
    libraryRoot: plan.workspaceRoot, configDir: path.dirname(common.configFile), sourceDir: plan.workspaceRoot, entries: [],
    rules: { ...rules, exclude: [...rules.exclude, ...libraryRoots] }, renderMarkdown, dataDir: common.dataDir || null, keepImages: true,
  }));
}

/** Extracts the libraries in `slugs` (in extract order); returns the slugs whose export hash changed. */
function extractLibraries(slugs, state) {
  const { order, context, publicApi, common, results } = state;
  const resultOf = (slug) => results.get(slug) || (common.session && common.session.resultOf(slug));
  order.filter((library) => slugs.has(library.slug)).forEach((library) => {
    const scope = scopeOf(library, resultOf, context, publicApi);
    results.set(library.slug, extractOneLibrary(library, { ...common, shared: { context, publicApi }, isSite: true, scope }));
  });
  const stages = order.map((library) => {
    const entries = resultOf(library.slug).entries;
    const view = libraryView(context, library);
    return { library, stage: findInventory({ context: view, publicApi, entries }, { name: library.name, version: library.version }, resultOf(library.slug).relationRules) };
  });
  const byNode = indexDeclarations(stages);
  const changed = new Set();
  stages.filter(({ library }) => slugs.has(library.slug)).forEach(({ library, stage }) => {
    const result = results.get(library.slug);
    result.inventory = timer.measure('inventory', () => finishInventory(stage, foreignView(byNode, library)));
    result.inventory.crossRefs = crossRefsOf(result.inventory, byNode);
    result.reexports = reexportsOf(library, publicApi, byNode);
    if (!common.session || common.session.keep(library.slug, result)) changed.add(library.slug);
  });
  return changed;
}

/**
 * @param plan    the library plan (config/library-plan.cjs) with more than one library
 * @param common  { repoRoot, workspaceRoot, configFile, dataDir, programLoader, raw, session, changedFiles }
 * @returns {{ plan, libraries: [{ library, result }], extracted: string[], relations, diagnostics, guides, gaps }}
 */
function runSite(plan, common) {
  const dirty = common.session ? common.session.dirtySlugs(plan, common.changedFiles) : new Set(plan.libraries.map((library) => library.slug));
  // Guide images are shared by all libraries: removed only when every library is extracted again.
  if (common.dataDir && dirty.size === plan.libraries.length) clearImages(common.dataDir);
  const { context, publicApi, gaps } = openSiteProgram(plan, common);
  addImportedLibraries(context);
  const state = { order: extractOrder(plan.libraries), context, publicApi, common, results: new Map() };
  const done = new Set();
  let pending = dirty;
  while (pending.size) {
    const changed = extractLibraries(pending, state);
    pending.forEach((slug) => done.add(slug));
    pending = new Set([...changed].flatMap((slug) => [...dependentsOf(plan.libraries, slug)]).filter((slug) => !done.has(slug)));
  }
  const libraries = plan.libraries.map((library) => ({ library, result: state.results.get(library.slug) || common.session.resultOf(library.slug) }));
  const resultList = libraries.map(({ library, result }) => ({ library, entries: result.entries, inventory: result.inventory }));
  return {
    plan,
    libraries,
    extracted: [...done],
    relations: siteRelations(resultList),
    diagnostics: [...plan.warnings.map((message) => ({ level: 'warning', code: 'config', message })), ...selectorCollisions(resultList)],
    guides: workspaceGuides(plan, common),
    gaps,
  };
}

module.exports = { runSite };
