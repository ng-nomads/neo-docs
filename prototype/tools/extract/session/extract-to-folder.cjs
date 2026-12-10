/**
 * One full extract into a data folder: library.json/.js, inventory.json/.js, guides.json/.js and
 * guides/. Used by main.cjs (one run, then the process ends) and by the dev extract worker
 * (extract-worker.cjs: many runs in one process, with a program loader that keeps the program).
 * With more than one library (config/library-plan.cjs) the site writer writes the site layout
 * (site/write-site.cjs, docs/MULTI-LIBRARY.md 5.1).
 * The phases go to the extract timer (profile/phase-timer.cjs, NEO_DOCS_PROFILE=1).
 */
const { runExtract } = require('../run-extract.cjs');
const { writeLibrary } = require('../write-library.cjs');
const { formatProblem } = require('../examples/examples-step.cjs');
const { buildInventory } = require('../inventory/build-inventory.cjs');
const { writeInventory } = require('../inventory/write-inventory.cjs');
const { countKinds } = require('../inventory/count-inventory.cjs');
const { writeGuides } = require('../guides/write-guides.cjs');
const { writeSite } = require('../site/write-site.cjs');
const { extractTimer: timer } = require('../../profile/phase-timer.cjs');
const { withSharedWalk } = require('../select/skip-folders.cjs');

/** The examples line and one line per problem. */
function problemLines(examples, label = '') {
  const { problems } = examples;
  const lines = [`examples${label}: ${examples.examples.length}, patterns: ${examples.patterns.length}, problems: ${problems.length}`];
  problems.forEach((problem) => lines.push(`  ${formatProblem(problem)}`));
  return lines;
}

/** One library: today's layout. */
function writeOneLibrary(outputDir, result) {
  const inventory = timer.measure('inventory', () => buildInventory(result.extracted, result.packageJson, result.relationRules));
  const extraStats = { kinds: countKinds(inventory.entities), guides: result.guides.length };
  timer.measure('write library', () => writeLibrary(outputDir, result.packageJson, result.entries, result.gaps, result.examples, result.groups, extraStats));
  timer.measure('write inventory', () => writeInventory(outputDir, inventory));
  timer.measure('write guides', () => writeGuides(outputDir, result.guides));
  return problemLines(result.examples);
}

/** More than one library: the site layout; the problem lines of every library. */
function writeManyLibraries(outputDir, site) {
  writeSite(outputDir, site);
  return site.libraries.flatMap(({ library, result }) => problemLines(result.examples, ` (${library.slug})`));
}

/**
 * @param options { repoRoot, libraryDir, outputDir, configFile, programLoader, session, changedFiles, modulesRoot }
 *   (each may be undefined: see run-extract.cjs); session and changedFiles: the dev worker (site/site-session.cjs)
 * @returns {{ lines: string[] }} the examples line and one `file:line: level: message` line per problem
 */
function extractToFolder(options) {
  const { outputDir } = options;
  const result = withSharedWalk(() => runExtract({ ...options, dataDir: outputDir }));
  return { lines: result.site ? writeManyLibraries(outputDir, result.site) : writeOneLibrary(outputDir, result) };
}

module.exports = { extractToFolder };
