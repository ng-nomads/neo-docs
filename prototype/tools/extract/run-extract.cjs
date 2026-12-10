/*
 * The whole extract in memory: library entries, examples, patterns, problems. Nothing is written.
 * Used by main.cjs (writes data/library.json) and check-docs.cjs (prints problems). Fully local.
 * The config gives the libraries (config/library-plan.cjs). One library: this file does the work.
 * More than one: site/run-site.cjs opens one program for all of them and calls extractOneLibrary.
 */
const fs = require('fs');
const path = require('path');
const { extractLibrary } = require('./extract-library.cjs');
const { readSidecars } = require('./anatomy/read-sidecars.cjs');
const { createMarkdownRenderer } = require('./markdown/render-markdown.cjs');
const { readExampleDocs, finishExamples } = require('./examples/examples-step.cjs');
const { readGroupsConfig } = require('../../../preview/tools/read-groups-config.cjs');
const { mapFolders } = require('./groups/map-folders.cjs');
const { readConfig } = require('../../../preview/tools/read-config.cjs');
const { readRelationsConfig } = require('../config/relations-config.cjs');
const { readGuidesConfig, readLibraryGuidesConfig, addEntryPointGuides } = require('./guides/guides-config.cjs');
const { buildGuides } = require('./guides/build-guides.cjs');
const { readLibraryPlan } = require('../config/library-plan.cjs');
const { extractTimer: timer } = require('../profile/phase-timer.cjs');

const toPosix = (file) => file.split(path.sep).join('/');

/**
 * The guides rules of a library. One library: the config `guides` (relative to the workspace root).
 * More than one: its own `guides` (relative to its root). Both add the markdown files at the root of
 * each secondary entry point (docs/MULTI-LIBRARY.md 3.3).
 */
function guideRulesOf(library, guidesRoot, isSite) {
  const rules = isSite ? readLibraryGuidesConfig(library.settings.guides) : readGuidesConfig(library.settings.guides);
  const folders = library.entryPoints.filter((entryPoint) => entryPoint.subPath).map((entryPoint) => toPosix(path.relative(guidesRoot, entryPoint.folder)));
  return addEntryPointGuides(rules, folders);
}

/**
 * Everything of one library: entries, examples, groups and guides.
 * @param library  the library layout (config/library-plan.cjs), with `settings` = its docs config
 * @param common   { repoRoot, workspaceRoot, configFile, dataDir, programLoader, shared, isSite, scope }
 *   repoRoot: the folder whose node_modules gives TypeScript and Angular; workspaceRoot: the base of guide paths
 *   shared: { context, publicApi } of the site program; scope: { entries, exports } of the libraries it uses
 */
function extractOneLibrary(library, common) {
  const { repoRoot, configFile, shared = null, isSite = false, scope = null } = common;
  const docsConfig = library.settings;
  const relationRules = readRelationsConfig(docsConfig.relations);
  const configDir = path.dirname(configFile);
  const sidecarGaps = [];
  const sidecars = readSidecars(configDir, docsConfig, sidecarGaps);
  const packageJson = { name: library.name, version: library.version };
  const sourceDir = library.sourceDir;
  const docFiles = timer.measure('examples > read files', () => readExampleDocs({ repoRoot, configDir, config: docsConfig, libraryDir: sourceDir }));
  const extracted = extractLibrary({ repoRoot, library, packageJson, sidecars, docsConfig, docFiles, shared, programLoader: common.programLoader || null });
  const { renderMarkdown } = createMarkdownRenderer(repoRoot);
  const examples = timer.measure('examples', () => finishExamples(extracted, {
    repoRoot, packageName: packageJson.name, docFiles, sidecars, docsConfig, renderMarkdown,
    scopeEntries: scope ? scope.entries : [], scopeExports: scope ? scope.exports : [],
  }));
  const groups = readGroupsConfig(docsConfig.groups);
  const groupGaps = mapFolders(extracted.entries, groups.folders);
  const guidesRoot = isSite ? library.rootDir : common.workspaceRoot || repoRoot;
  const guideRules = guideRulesOf(library, guidesRoot, isSite);
  const guides = timer.measure('guides', () => buildGuides({ libraryRoot: guidesRoot, configDir, sourceDir, entries: extracted.entries, rules: guideRules, renderMarkdown, dataDir: common.dataDir || null, keepImages: isSite }));
  const gaps = [...sidecarGaps, ...extracted.gaps, ...groupGaps, ...guides.problems];
  return { library, packageJson, relationRules, groups, entries: extracted.entries, gaps, examples, configFile, extracted, guides: guides.guides };
}

/**
 * Each option falls back to the neo-docs config (--config, NEO_DOCS_CONFIG or the trial config).
 * @param options.repoRoot    the library repo (read-only); with more than one library: the workspace root
 * @param options.libraryDir  the library source folder (one library)
 * @param options.configFile  the neo-docs config (JSON form for the prototype)
 * @param options.dataDir     where guide images are copied (main.cjs); none: the guides are only checked
 * @param options.programLoader keeps the program between runs (the dev extract worker, session/)
 * @param options.modulesRoot the folder whose node_modules gives TypeScript and Angular (default: the plan's
 *   `workspace.modules`, else repoRoot; tests)
 * @param options.libraries  `--library` values: extract only these libraries (config/library-filter.cjs)
 * @returns one library: today's result; more than one: `{ site }` (site/run-site.cjs)
 */
function runExtract(options = {}) {
  const config = options.repoRoot && options.configFile ? null : readConfig();
  const repoRoot = options.repoRoot || config.libraryRoot;
  const configFile = options.configFile || config.file;
  const configText = fs.existsSync(configFile) ? fs.readFileSync(configFile, 'utf8') : '{}';
  const docsConfig = JSON.parse(configText);
  const planOptions = { configFile, libraryRoot: repoRoot, sourceDir: options.libraryDir || (config && config.sourceDir), workspaceRoot: docsConfig.library ? null : repoRoot, only: options.libraries || null };
  const read = () => readLibraryPlan(docsConfig, planOptions);
  // The dev worker keeps the plan between saves (site/site-session.cjs); a one-shot run reads it.
  const plan = options.session ? options.session.planOf(JSON.stringify([configText, planOptions]), options.changedFiles || null, read) : read();
  const common = { repoRoot: options.modulesRoot || plan.modulesRoot || repoRoot, workspaceRoot: plan.workspaceRoot, configFile, dataDir: options.dataDir || null, programLoader: options.programLoader || null };
  if (plan.libraries.length > 1) return { site: require('./site/run-site.cjs').runSite(plan, { ...common, raw: docsConfig, session: options.session || null, changedFiles: options.changedFiles || null }) };
  return { ...extractOneLibrary(plan.libraries[0], common), plan };
}

module.exports = { runExtract, extractOneLibrary };
