/**
 * Preview groups (docs/MULTI-LIBRARY.md 6.2, step 8). One preview build holds one Angular runtime, so
 * libraries that resolve the same @angular/core file share one build. A library that resolves another
 * @angular/core gets its own group, and so its own build. `preview.split: true` in the settings of a
 * library forces a group of one (for example a zoneless library that must run with no zone.js at all).
 *
 * The group of the default library (the first one) is the default group: its output is `preview/`.
 * Every other group is written to `preview/<name>/`, where the name is the slug of its first library.
 */
const fs = require('fs');
const path = require('path');

/**
 * The @angular/core package.json that a folder resolves (Node rules: the folder, then its parents),
 * else the one of the modules root (`workspace.modules`), else null.
 */
function angularCoreOf(folder, modulesRoot = null) {
  for (const start of [folder, modulesRoot].filter(Boolean)) {
    try {
      return fs.realpathSync(require.resolve('@angular/core/package.json', { paths: [start] }));
    } catch {
      // not installed from this folder
    }
  }
  return null;
}

/** The version in a package.json file, or null when it cannot be read. */
function versionOf(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')).version || null;
  } catch {
    return null;
  }
}

/**
 * @param libraries   the libraries of the plan (rootDir, slug, settings), the default library first
 * @param modulesRoot the folder whose node_modules gives Angular when a library resolves none
 * @param coreOf      (folder) -> the @angular/core package.json file (tests give their own)
 * @returns {{ name, angularCore, version, libraries: string[], isDefault }[]} the default group first
 */
function previewGroups(libraries, { modulesRoot = null, coreOf = (folder) => angularCoreOf(folder, modulesRoot) } = {}) {
  const groups = new Map();
  libraries.forEach((library) => {
    const core = coreOf(library.rootDir);
    const isSplit = !!(library.settings && library.settings.preview && library.settings.preview.split === true);
    const key = isSplit ? `split:${library.slug}` : `core:${core || 'not installed'}`;
    if (!groups.has(key)) groups.set(key, { angularCore: core, version: versionOf(core), libraries: [] });
    groups.get(key).libraries.push(library.slug);
  });
  return [...groups.values()].map((group, index) => ({ name: index === 0 ? '' : group.libraries[0], ...group, isDefault: index === 0 }));
}

/** The preview folder of a group, relative to the site root, with a trailing `/`: `preview/` or `preview/<name>/`. */
function groupPreviewPath(group) {
  return group.name ? `preview/${group.name}/` : 'preview/';
}

/** slug -> preview folder of its group (relative to the site root). */
function previewPathsBySlug(groups) {
  return Object.fromEntries(groups.flatMap((group) => group.libraries.map((slug) => [slug, groupPreviewPath(group)])));
}

/** The output folder of a group below the preview folder of the site. */
function groupOutput(previewOutput, group) {
  return group.name ? path.join(previewOutput, group.name) : previewOutput;
}

module.exports = { previewGroups, angularCoreOf, groupPreviewPath, previewPathsBySlug, groupOutput };
