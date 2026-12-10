/*
 * The library inventory: every top-level declaration of the library with a kind, the relation
 * graph between them (and to package classes), and the numbers for the dashboard.
 * It reuses the TypeScript program of the extract (no second program), so it adds little time.
 * Schema: docs/PLAN.md 3.5. Written by write-inventory.cjs as data/inventory.json and inventory.js.
 * Two steps, so a site with many libraries can give every library the ids of the others before the
 * relations are read (extract/site/): findInventory (declarations and ids), then finishInventory.
 */
const { createSyntaxReader } = require('../classes/read-syntax.cjs');
const { readExternalModules } = require('../program/load-program.cjs');
const { findDeclarations } = require('./declarations/find-declarations.cjs');
const { describeRecord } = require('./declarations/describe-record.cjs');
const { assignIds } = require('./declarations/assign-ids.cjs');
const { readRelations } = require('./relations/read-relations.cjs');
const { hideExternals } = require('./relations/exclude-externals.cjs');
const { countInventory, KIND_ORDER, KIND_GROUPS } = require('./count-inventory.cjs');
const { SCHEMA_VERSION } = require('../write-library.cjs');
const { extractTimer: timer } = require('../../profile/phase-timer.cjs');

function sortEntities(entities) {
  const rank = (kind) => KIND_ORDER.indexOf(kind);
  return entities.sort((first, second) => rank(first.kind) - rank(second.kind) || first.name.localeCompare(second.name) || first.id.localeCompare(second.id));
}

/** The tools that every step shares. */
function makeTools(extracted, packageName) {
  const { context, publicApi } = extracted;
  return {
    typescript: context.typescript,
    checker: context.checker,
    syntax: createSyntaxReader(context.typescript),
    sourceFiles: context.sourceFiles,
    libraryDir: context.libraryDir,
    repoRoot: context.repoRoot,
    fileOwner: context.fileOwner,
    isLibraryFile: context.isLibraryFile,
    externalModules: readExternalModules(context),
    publicApi,
    packageName,
  };
}

/**
 * Step 1: the declarations of the library, with ids and records.
 * @param extracted    { context, publicApi, entries } of extract-library.cjs
 * @param packageJson  `{ name, version }` of the library
 * @param relationRules  `{ exclude }` of `relations` (config/relations-config.cjs); none: nothing is hidden
 */
function findInventory(extracted, packageJson, relationRules = { exclude: [] }) {
  const tools = makeTools(extracted, packageJson.name);
  const keptEntries = new Map(extracted.entries.map((entry) => [`${entry.path}#${entry.className}`, entry]));
  const allFound = timer.measure('inventory > declarations', () => findDeclarations(tools, keptEntries));
  const foundList = allFound.filter((found) => !found.isExcluded);
  assignIds(foundList);
  foundList.forEach((found) => {
    found.record = { id: found.id, ...describeRecord(tools, found) };
  });
  return { tools, packageJson, relationRules, entries: extracted.entries, foundList, excludedList: allFound.filter((found) => found.isExcluded) };
}

/**
 * Step 2: the relations and the counts.
 * @param found        the result of findInventory
 * @param foreignByNode  declaration node -> { siteId, found, library } of the other libraries of the site (none: one library)
 * @returns the inventory object (see docs/PLAN.md 3.5); `foreignTargets`: the ids of other libraries that an edge names
 */
function finishInventory({ tools, packageJson, relationRules, entries, foundList, excludedList }, foreignByNode = null) {
  const relationTools = { ...tools, foreignByNode: foreignByNode || new Map() };
  const read = timer.measure('inventory > relations', () => readRelations(relationTools, foundList, excludedList, entries));
  const { edges, externals, hidden } = hideExternals(read.edges, read.externals, (relationRules || {}).exclude || [], packageJson.name);
  const entities = sortEntities(foundList.map((found) => found.record));
  return {
    /** The same version as library.json: the two files change together. */
    schemaVersion: SCHEMA_VERSION,
    name: packageJson.name,
    version: packageJson.version,
    kindGroups: KIND_GROUPS,
    stats: { ...countInventory(entities, edges, externals), ...(hidden ? { hiddenExternals: hidden } : {}) },
    entities,
    externals,
    edges,
  };
}

/** One library: both steps. */
function buildInventory(extracted, packageJson, relationRules) {
  return finishInventory(findInventory(extracted, packageJson, relationRules));
}

module.exports = { buildInventory, findInventory, finishInventory };
