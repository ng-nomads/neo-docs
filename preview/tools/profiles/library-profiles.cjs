/**
 * The preview profile of each library (docs/MULTI-LIBRARY.md 6.2): its styles, fonts, head, canvas,
 * providers, stubs, change detection, assets and generate steps. The values come from the merged
 * `preview` block of the library (the top-level `preview`, then `libraries.settings.<package>.preview`).
 *
 * Styles: the own styles of the libraries in `dependsOn` (and of their dependencies) come first, then the
 * own styles of the library, so a `ui-forms` frame gets the `ui-core` theme, as a real app would.
 * `preview.dependencyStyles: false` turns that off for one library.
 *
 * Paths: `{lib}`, `{workspace}` and `{config}` are already replaced (config/merge-settings.cjs).
 * `{library}` is the workspace root, `{generated}` is the generated folder of the preview workspace,
 * and any other relative path is relative to the config file (preview/tools/read-config.cjs rules).
 */
const path = require('path');
const { readCanvas } = require('../read-config.cjs');

/** A config path as an absolute path. */
function pathResolver({ configDir, workspaceRoot, generatedDir }) {
  return (value) => {
    if (!value) return value;
    if (value.startsWith('{library}')) return path.join(workspaceRoot, value.slice('{library}'.length));
    if (value.startsWith('{generated}')) return path.join(generatedDir, value.slice('{generated}'.length));
    return path.resolve(configDir, value);
  };
}

/** The own profile values of one library, from its merged `preview` block. */
function ownProfile(library, resolve, isZoneDefault) {
  const preview = (library.settings && library.settings.preview) || {};
  const where = `the preview settings of ${library.name}`;
  if (preview.split !== undefined && typeof preview.split !== 'boolean') throw new Error(`Config error: preview.split in ${where} must be true or false.`);
  return {
    slug: library.slug,
    name: library.name,
    zone: typeof preview.zone === 'boolean' ? preview.zone : isZoneDefault,
    network: preview.network === true,
    generate: preview.generate || [],
    ownStyles: (preview.styles || []).map(resolve),
    isDependencyStylesOn: preview.dependencyStyles !== false,
    assets: preview.assets ? resolve(preview.assets) : null,
    head: preview.head || [],
    canvas: readCanvas(preview.canvas),
    fonts: (preview.fonts || []).map((source) => (/^https?:\/\//.test(source) ? source : resolve(source))),
    providers: preview.providers ? resolve(preview.providers) : null,
    stubs: preview.stubs ? resolve(preview.stubs) : null,
  };
}

/** The slugs that a library uses, its dependencies first (depth first, each once). */
function dependencyOrder(slug, bySlug, seen = new Set()) {
  const library = bySlug.get(slug);
  if (!library || seen.has(slug)) return [];
  seen.add(slug);
  return [...library.dependsOn.flatMap((dependency) => dependencyOrder(dependency, bySlug, seen)), slug];
}

/**
 * @param libraries the libraries of the plan (one preview build), the default library first
 * @param folders   { configDir, workspaceRoot, generatedDir, isZoneDefault } (isZoneDefault: the project has zone.js; unset counts as true)
 * @returns one profile per library: own values plus `styles` (dependency styles first, no repeats)
 */
function libraryProfiles(libraries, folders) {
  const resolve = pathResolver(folders);
  const own = new Map(libraries.map((library) => [library.slug, ownProfile(library, resolve, folders.isZoneDefault !== false)]));
  const bySlug = new Map(libraries.map((library) => [library.slug, library]));
  return libraries.map((library) => {
    const profile = own.get(library.slug);
    const order = profile.isDependencyStylesOn ? dependencyOrder(library.slug, bySlug) : [library.slug];
    const styles = [...new Set(order.flatMap((slug) => own.get(slug).ownStyles))];
    return { ...profile, styles };
  });
}

module.exports = { libraryProfiles, pathResolver, dependencyOrder };
