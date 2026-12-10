/*
 * The packages of a package-manager workspace: `workspaces` in the root package.json (a list, or an
 * object with `packages`), else `packages` in pnpm-workspace.yaml. The globs are expanded on disk.
 * The fallback when no workspace file names a library: every folder with an ng-package.json and a
 * package.json next to it.
 * Each folder becomes a candidate `{ project, root, type: null }` (find-libraries.cjs keeps the ones
 * with an ng-package.json).
 */
const fs = require('fs');
const path = require('path');
const { readJsonFile, readPnpmPackages } = require('./read-json.cjs');
const { findFilesNamed, toPosix, isSkipped } = require('./angular-projects.cjs');

/** The workspace globs and where they come from, or null when there are none. */
function readWorkspaceGlobs(workspaceRoot) {
  const rootPackage = readJsonFile(path.join(workspaceRoot, 'package.json')) || {};
  const listed = Array.isArray(rootPackage.workspaces) ? rootPackage.workspaces : (rootPackage.workspaces || {}).packages;
  if (Array.isArray(listed) && listed.length) return { source: 'package.json workspaces', globs: listed };
  const pnpm = readPnpmPackages(path.join(workspaceRoot, 'pnpm-workspace.yaml'));
  return pnpm && pnpm.length ? { source: 'pnpm-workspace.yaml', globs: pnpm } : null;
}

/** The folders (relative) that one glob names: `packages/*`, `libs/**`, or a plain folder. */
function expandGlob(workspaceRoot, glob) {
  const parts = glob.replace(/^\.\//, '').replace(/\/$/, '').split('/');
  let folders = [''];
  parts.forEach((part) => {
    folders = folders.flatMap((folder) => expandPart(workspaceRoot, folder, part));
  });
  return folders.filter((folder) => fs.existsSync(path.join(workspaceRoot, folder, 'package.json')));
}

function expandPart(workspaceRoot, folder, part) {
  const absolute = path.join(workspaceRoot, folder);
  if (!fs.existsSync(absolute)) return [];
  const join = (name) => (folder ? `${folder}/${name}` : name);
  const children = () => fs.readdirSync(absolute, { withFileTypes: true }).filter((dirent) => dirent.isDirectory() && !isSkipped(dirent.name)).map((dirent) => join(dirent.name));
  if (part === '**') return [folder, ...children().flatMap((child) => expandPart(workspaceRoot, child, '**'))];
  if (!part.includes('*')) return [join(part)];
  const expression = new RegExp(`^${part.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
  return children().filter((child) => expression.test(child.split('/').pop()));
}

/** The packages of the workspace file, or null when there is no workspace file. */
function readWorkspacePackages(workspaceRoot) {
  const found = readWorkspaceGlobs(workspaceRoot);
  if (!found) return null;
  const negated = found.globs.filter((glob) => glob.startsWith('!')).flatMap((glob) => expandGlob(workspaceRoot, glob.slice(1)));
  const folders = [...new Set(found.globs.filter((glob) => !glob.startsWith('!')).flatMap((glob) => expandGlob(workspaceRoot, glob)))]
    .filter((folder) => !negated.includes(folder));
  return { source: found.source, candidates: folders.map((root) => ({ project: path.basename(root), root, type: null })) };
}

/** The fallback: every ng-package.json with a package.json next to it is one library root. */
function readNgPackageRoots(workspaceRoot) {
  const roots = findFilesNamed(workspaceRoot, 'ng-package.json').map((file) => path.dirname(file))
    .filter((folder) => fs.existsSync(path.join(folder, 'package.json')));
  return roots.map((folder) => {
    const root = toPosix(path.relative(workspaceRoot, folder));
    return { project: path.basename(folder), root, type: 'library' };
  });
}

module.exports = { readWorkspacePackages, readNgPackageRoots, expandGlob };
