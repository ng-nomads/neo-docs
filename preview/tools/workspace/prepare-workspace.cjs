/**
 * Writes every generated input of a preview of more than one library (config forms B and C), one
 * preview workspace per preview group (tools/profiles/preview-groups.cjs, preview-workspace.cjs):
 * the generate steps of each library, the fonts of every library, the profile hooks, the registry,
 * the render helps and the examples. The shell data (sidecars, layout) is written as in one library.
 * Only changed files are written, so a dev watch rebuilds only after a real change.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { FONT_CACHE, PREVIEW } = require('../read-config.cjs');
const { docsFileFinder } = require('../prepare-build.cjs');
const { syncFolder } = require('../generate/write-if-changed.cjs');
const { writeSidecars } = require('../generate/write-sidecars.cjs');
const { writeLayoutData } = require('../generate/write-layout.cjs');
const { previewGroups } = require('../profiles/preview-groups.cjs');
const { libraryProfiles } = require('../profiles/library-profiles.cjs');
const { writeProfileFonts } = require('../profiles/profile-fonts.cjs');
const { writeProfileHooks } = require('../profiles/profile-hooks.cjs');
const { writeLibraryRegistry } = require('../profiles/library-registry.cjs');
const { workspaceOf, setUpWorkspace, previewPathsOf, linkModules } = require('./preview-workspace.cjs');
const { hasProjectPackage } = require('../../../prototype/tools/install/load-module.cjs');

/** The data files of a library: the site layout (data/libraries/<slug>/), else the one-library layout. */
function dataFilesOf(dataDir, slug) {
  const folder = fs.existsSync(path.join(dataDir, 'libraries', slug, 'library.json')) ? path.join(dataDir, 'libraries', slug) : dataDir;
  return { dataFile: path.join(folder, 'library.json'), inventoryFile: path.join(folder, 'inventory.json') };
}

/** The generate steps of the libraries of a group (each list of steps once), with {library} and {generated}. */
function runGenerateSteps(workspace, profiles, workspaceRoot, { isQuiet }) {
  fs.rmSync(workspace.stepOutput, { recursive: true, force: true });
  fs.mkdirSync(workspace.stepOutput, { recursive: true });
  const lists = [...new Map(profiles.map((profile) => [JSON.stringify(profile.generate), profile.generate])).values()];
  lists.flat().forEach((step) => {
    if (!isQuiet) console.log(`prepare-build: ${step.what || step.run}`);
    const args = step.args.map((arg) => arg.replace('{library}', workspaceRoot).replace('{generated}', workspace.stepOutput));
    execFileSync(path.resolve(workspace.dir, step.run), args, { stdio: isQuiet ? 'ignore' : 'inherit', cwd: workspace.dir });
  });
  syncFolder(workspace.stepOutput, workspace.generated, { removeStale: false });
}

/** The groups of this run: the built libraries (the `--library` filter, or `slugs`) by @angular/core. */
function groupsOf(config, { slugs = null, variant = '' } = {}) {
  const plan = config.libraryPlan();
  const all = plan.allLibraries || plan.libraries;
  const built = slugs ? all.filter((library) => slugs.includes(library.slug)) : plan.libraries;
  const configDir = path.dirname(config.file);
  return previewGroups(built, { modulesRoot: plan.modulesRoot }).map((group) => {
    const workspace = workspaceOf(config.file, { group: group.name, variant });
    const folders = { configDir, workspaceRoot: plan.workspaceRoot, generatedDir: workspace.generated, isZoneDefault: hasProjectPackage('zone.js', plan.modulesRoot) };
    const profiles = libraryProfiles(all, folders).filter((profile) => group.libraries.includes(profile.slug));
    const libraries = group.libraries.map((slug) => all.find((library) => library.slug === slug));
    return { ...group, workspace, profiles, libraries, plan, allProfiles: libraryProfiles(built, folders) };
  });
}

/** The data inputs of one group (registry, render helps, examples). */
function writeGroupData(config, group) {
  const dataDir = path.dirname(config.data);
  const libraries = group.libraries.map((library) => ({
    slug: library.slug, name: library.name, sourceDir: library.sourceDir,
    network: group.profiles.find((profile) => profile.slug === library.slug).network, ...dataFilesOf(dataDir, library.slug),
  }));
  return writeLibraryRegistry({ generatedDir: group.workspace.generated, libraries, docsFileOf: docsFileFinder(config) });
}

function writeShellData(config) {
  const sidecars = config.sidecarData ? writeSidecars(config.sidecars, config.sidecarData, config.canvas) : 0;
  if (config.layoutData) writeLayoutData(config.layout, config.layoutData);
  return sidecars;
}

/**
 * Everything, for each group. `overrides` replace config values (the build writes its data to its own folder).
 * @param options.slugs   build these libraries (default: the plan, after `--library`)
 * @param options.variant the workspace variant (`split-<slug>` for one site of `--split`)
 * @returns the groups, each with its `workspace`
 */
async function prepareGroups(config, { slugs = null, variant = '', isQuiet = false } = {}) {
  const groups = groupsOf(config, { slugs, variant });
  for (const group of groups) {
    fs.mkdirSync(group.workspace.generated, { recursive: true });
    linkModules(group.workspace, group.plan.modulesRoot);
    runGenerateSteps(group.workspace, group.profiles, group.plan.workspaceRoot, { isQuiet });
    const fontsByLibrary = await writeProfileFonts(group.allProfiles, { cacheDir: FONT_CACHE, outDir: path.join(group.workspace.generated, 'fonts') });
    const indexTemplate = path.join(PREVIEW, 'src/index.html');
    const styleBundles = writeProfileHooks({ generatedDir: group.workspace.generated, profiles: group.profiles, fontsByLibrary, paths: previewPathsOf(group.plan), indexTemplate });
    setUpWorkspace(group.workspace, { modulesRoot: group.plan.modulesRoot, styleBundles });
    const counts = writeGroupData(config, group);
    if (!isQuiet) console.log(`prepare-build: libraries ${group.libraries.map((library) => library.slug).join(', ')}; ${counts.entries} entries; ${counts.examples} examples; workspace ${group.workspace.dir}`);
  }
  writeShellData(config);
  return groups;
}

/** After a library or docs change (dev): the generate steps and the data inputs of each group. No fonts, no hooks. */
function refreshGroupsData(config, { isGenerated = true } = {}) {
  return groupsOf(config).map((group) => {
    if (isGenerated) runGenerateSteps(group.workspace, group.profiles, group.plan.workspaceRoot, { isQuiet: true });
    writeShellData(config);
    return writeGroupData(config, group);
  });
}

module.exports = { prepareGroups, refreshGroupsData, groupsOf };
