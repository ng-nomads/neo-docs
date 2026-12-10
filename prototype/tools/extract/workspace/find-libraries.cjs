/*
 * Finds the Angular libraries of a workspace (docs/MULTI-LIBRARY.md 2.2). Read only. The first source
 * that gives a documented library wins:
 *   1. angular.json (Angular CLI)        2. project.json files (Nx)
 *   3. package.json `workspaces`, else pnpm-workspace.yaml   4. every ng-package.json with a package.json
 * A project is a library only when its root has an ng-package.json (or `ngPackage` in package.json).
 * Apps and other packages are skipped, each with its reason, so `neo-docs libraries` can say why.
 */
const path = require('path');
const { readJsonFile } = require('./read-json.cjs');
const { readAngularProjects, readNxProjects } = require('./angular-projects.cjs');
const { readWorkspacePackages, readNgPackageRoots } = require('./package-workspaces.cjs');
const { listEntryPoints, readNgPackage } = require('./entry-points.cjs');
const { assignSlugs } = require('./library-slugs.cjs');

/** The sources in their order: each gives a list of candidates, or null when its file is missing. */
const SOURCES = [
  { name: 'angular.json', read: readAngularProjects },
  { name: 'project.json', read: readNxProjects },
  { name: 'workspaces', read: (root) => readWorkspacePackages(root) },
  { name: 'ng-package.json', read: readNgPackageRoots },
];

/** The reason a candidate is not a library, or null when it is one. */
function skipReason(workspaceRoot, candidate) {
  if (candidate.type === 'application') return 'application';
  const rootDir = path.join(workspaceRoot, candidate.root);
  const ngPackageFile = candidate.ngPackageFile ? path.join(workspaceRoot, candidate.ngPackageFile) : null;
  if (!readNgPackage(rootDir, ngPackageFile)) return 'no ng-package.json';
  const packageJson = readJsonFile(path.join(rootDir, 'package.json'));
  return packageJson && packageJson.name ? null : 'no package.json with a name';
}

/** One detected library, before its entry points and slug. */
function makeLibrary(workspaceRoot, candidate) {
  const rootDir = path.join(workspaceRoot, candidate.root);
  const packageJson = readJsonFile(path.join(rootDir, 'package.json'));
  return {
    name: packageJson.name,
    version: packageJson.version || '0.0.0',
    description: packageJson.description || null,
    project: candidate.project,
    root: candidate.root,
    rootDir,
    ngPackageFile: candidate.ngPackageFile ? path.join(workspaceRoot, candidate.ngPackageFile) : null,
    tsConfig: candidate.tsConfig ? path.join(workspaceRoot, candidate.tsConfig) : null,
    selectorPrefix: candidate.prefix || null,
    dependencies: Object.keys({ ...packageJson.dependencies, ...packageJson.peerDependencies }),
  };
}

/** Splits the candidates of one source into libraries and skipped projects. */
function sortCandidates(workspaceRoot, candidates) {
  const libraries = [];
  const skipped = [];
  candidates.forEach((candidate) => {
    const reason = skipReason(workspaceRoot, candidate);
    if (reason) skipped.push({ root: candidate.root, reason });
    else libraries.push(makeLibrary(workspaceRoot, candidate));
  });
  return { libraries, skipped };
}

/** Adds the entry points, the slugs and `dependsOn` (slugs of the other libraries it uses). */
function finishLibraries(libraries) {
  const roots = new Set(libraries.map((library) => library.rootDir));
  libraries.forEach((library) => {
    const otherRoots = new Set([...roots].filter((root) => root !== library.rootDir));
    library.entryPoints = listEntryPoints(library.rootDir, library.name, { otherRoots, ngPackageFile: library.ngPackageFile });
  });
  assignSlugs(libraries);
  const slugByName = new Map(libraries.map((library) => [library.name, library.slug]));
  libraries.forEach((library) => {
    library.dependsOn = library.dependencies.filter((name) => slugByName.has(name) && name !== library.name).map((name) => slugByName.get(name));
  });
  return libraries;
}

/**
 * @param workspaceRoot absolute
 * @returns {{ detectedFrom: string | null, libraries: object[], skipped: { root, reason }[] }}
 */
function detectLibraries(workspaceRoot) {
  let firstFound = null;
  for (const source of SOURCES) {
    const found = source.read(workspaceRoot);
    if (!found) continue;
    const candidates = Array.isArray(found) ? found : found.candidates;
    const detectedFrom = Array.isArray(found) ? source.name : found.source;
    const sorted = { detectedFrom, ...sortCandidates(workspaceRoot, candidates) };
    if (sorted.libraries.length) return { ...sorted, libraries: finishLibraries(sorted.libraries) };
    firstFound = firstFound || sorted;
  }
  return firstFound || { detectedFrom: null, libraries: [], skipped: [] };
}

module.exports = { detectLibraries, finishLibraries };
