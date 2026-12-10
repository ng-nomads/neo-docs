/*
 * `neo-docs libraries --changed <git ref>` (docs/MULTI-LIBRARY.md 8.4, CI "build changed only"):
 * prints the slugs of the libraries that a change touches, one per line, for
 * `neo-docs build --split --library <slug> ...`.
 * A changed file belongs to the library whose root holds it (the longest root wins). The libraries
 * that use a changed library (`dependsOn`, also through other libraries) are changed too, because their
 * sites show its parts. A change outside every library root that can change every site (the config,
 * a lockfile, a workspace or tsconfig file) changes all libraries. Other files (a workspace guide,
 * an app) change none.
 */
const path = require('path');
const { execFileSync } = require('child_process');

/** Files outside the libraries that change every site. */
const SITE_WIDE = /(^|\/)(package\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|angular\.json|nx\.json|pnpm-workspace\.yaml|tsconfig[^/]*\.json|neo-docs\.config\.[a-z]+)$/;

const toPosix = (file) => file.split(path.sep).join('/');

/** The library (slug) that holds a file, by the longest root; null when none does. */
function ownerOf(file, libraries) {
  const rootOf = (library) => (library.root && library.root !== '.' ? library.root : '');
  const owners = libraries.filter((library) => !rootOf(library) || file === rootOf(library) || file.startsWith(`${rootOf(library)}/`));
  return owners.sort((first, second) => rootOf(second).length - rootOf(first).length)[0] || null;
}

/**
 * @param files     changed files, relative to the workspace root (posix)
 * @param libraries the libraries of the plan (slug, root relative to the workspace, dependsOn)
 * @param options.configFile the config file, relative to the workspace root (a change changes all)
 * @returns the changed slugs, in plan order
 */
function changedLibraries(files, libraries, { configFile = null } = {}) {
  const changed = new Set();
  files.map(toPosix).forEach((file) => {
    const owner = ownerOf(file, libraries);
    if (owner) changed.add(owner.slug);
    else if (SITE_WIDE.test(file) || (configFile && file === configFile)) libraries.forEach((library) => changed.add(library.slug));
  });
  let isGrowing = true;
  while (isGrowing) {
    const before = changed.size;
    libraries.filter((library) => library.dependsOn.some((slug) => changed.has(slug))).forEach((library) => changed.add(library.slug));
    isGrowing = changed.size > before;
  }
  return libraries.map((library) => library.slug).filter((slug) => changed.has(slug));
}

/** The files that changed between a git ref and the working tree, relative to the workspace root. */
function gitChangedFiles(workspaceRoot, ref) {
  const top = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: workspaceRoot, encoding: 'utf8' }).trim();
  const names = execFileSync('git', ['diff', '--name-only', ref], { cwd: workspaceRoot, encoding: 'utf8' }).split('\n').filter(Boolean);
  return names.map((name) => toPosix(path.relative(workspaceRoot, path.join(top, name)))).filter((name) => !name.startsWith('..'));
}

module.exports = { changedLibraries, gitChangedFiles, ownerOf };
