/* Writes data/library.json (for tools) and data/library.js (for the static site). */
const fs = require('fs');
const path = require('path');

/**
 * Minor version: this release only adds optional fields. 0.3.0 adds `examples`, `patterns`, `pipes`,
 * `exampleProblems`, and on entries `examples`, `usedInExamples`, `variants`, `anatomy.parts`.
 * 0.4.0 adds `stats.kinds` (declarations per kind) and the inventory file (inventory/, PLAN.md 3.5).
 * 0.5.0 adds `stats.guides` (the number of guides; the guides are in their own file, guides/).
 * 0.6.0 adds, for more than one entry point or library (docs/MULTI-LIBRARY.md 5.3): `entryPoint` and
 * `alsoExportedFrom` on entries, pipes and inventory entities (`importFrom` names the entry point);
 * with more than one library also `library`, `reexports` (library.json) and `crossRefs` (inventory.json).
 */
const SCHEMA_VERSION = '0.6.0';

const sumOf = (entries, count) => entries.reduce((total, entry) => total + count(entry), 0);

function makeStats(entries) {
  return {
    components: entries.filter((entry) => entry.kind === 'component').length,
    directives: entries.filter((entry) => entry.kind === 'directive').length,
    inputs: sumOf(entries, (entry) => entry.inputs.length),
    outputs: sumOf(entries, (entry) => entry.outputs.length),
    slots: sumOf(entries, (entry) => entry.slots.length),
    contentQueries: sumOf(entries, (entry) => entry.contentQueries.length),
    mdFiles: sumOf(entries, (entry) => entry.docs.length),
    withDocs: entries.filter((entry) => entry.docs.length).length,
    notPublic: entries.filter((entry) => !entry.isPublic).length,
    anatomyBySource: Object.fromEntries(['tags', 'examples', 'sidecar', 'auto'].map((source) => [source, entries.filter((entry) => entry.anatomy.source === source).length])),
    untypedInputs: sumOf(entries, (entry) => entry.inputs.filter((input) => input.type === 'unknown').length),
  };
}

/**
 * `examples` = { examples, patterns, pipes, problems } from the examples step (optional).
 * `extraStats` = { kinds: declarations per kind (inventory/count-inventory.cjs), guides: the guide count }, optional.
 * `siteFields` = { library, reexports } of a site with more than one library (extract/site/), optional.
 */
function writeLibrary(outputDir, packageJson, entries, gaps, examples = { examples: [], patterns: [], pipes: [], problems: [] }, groups = { order: [] }, extraStats = {}, siteFields = {}) {
  const library = {
    schemaVersion: SCHEMA_VERSION,
    name: packageJson.name,
    version: packageJson.version,
    stats: { ...makeStats(entries), examples: examples.examples.length, patterns: examples.patterns.length, kinds: extraStats.kinds || {}, guides: extraStats.guides || 0 },
    gaps,
    /** The order of the top-level tree groups (config `groups.order`). */
    groupOrder: groups.order,
    entries,
    pipes: examples.pipes,
    examples: examples.examples,
    patterns: examples.patterns,
    exampleProblems: examples.problems,
    ...siteFields,
  };
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(path.join(outputDir, 'library.json'), JSON.stringify(library, null, 1));
  fs.writeFileSync(path.join(outputDir, 'library.js'), `window.NEO_LIBRARY = ${JSON.stringify(library)};\n`);
  console.log(JSON.stringify(library.stats, null, 1));
  console.log('gaps:', gaps.length);
  gaps.slice(0, 30).forEach((gap) => console.log('  -', gap));
}

module.exports = { writeLibrary, SCHEMA_VERSION };
