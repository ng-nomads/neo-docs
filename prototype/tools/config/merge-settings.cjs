/*
 * The config block of one library (docs/MULTI-LIBRARY.md 3.2): the top-level blocks are the defaults,
 * `libraries.settings.<package>` is laid over them. An object merges key by key; an array or a value
 * replaces the default. There is no deep array merge, so the result is easy to predict.
 * Placeholders in the result: {lib} = the library root, {workspace} = the workspace root, {config} =
 * the config folder. `{library}` and `{generated}` keep their meaning (preview/tools/read-config.cjs).
 */

const { mergeRelations } = require('./relations-config.cjs');

/** The keys a library block may set, with a short note for the error line. */
const LIBRARY_KEYS = Object.freeze([
  'components', 'groups', 'quality', 'guides', 'docs', 'examples', 'stories', 'sidecars', 'samples', 'preview',
  'relations', 'slug', 'title', 'description', 'root', 'entry', 'sourceDir',
]);
/** Keys that are for the whole site: a library block cannot set them. */
const SITE_KEYS = Object.freeze(['site', 'ai', 'playground', 'workspace', 'data', 'library', 'libraries', 'analyze']);
/** Keys of a library block that describe the library, not its docs options. */
const IDENTITY_KEYS = Object.freeze(['slug', 'title', 'description', 'root', 'entry', 'sourceDir']);
/**
 * Top-level blocks that are not defaults of a library: the site-wide keys, and `guides` (with more than
 * one library, the top-level guides are the workspace guides; a library has its own, MULTI-LIBRARY.md 3.3).
 */
const NOT_INHERITED = new Set([...SITE_KEYS, 'guides']);

const isPlainObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);

/** `override` laid over `base`: objects key by key, anything else replaces. */
function mergeBlock(base, override) {
  if (override === undefined) return base;
  if (!isPlainObject(base) || !isPlainObject(override)) return override;
  const merged = { ...base };
  Object.entries(override).forEach(([key, value]) => { merged[key] = mergeBlock(base[key], value); });
  return merged;
}

/** Every string in the value with its placeholders replaced. */
function replacePlaceholders(value, folders) {
  if (typeof value === 'string') {
    return value.replace(/\{(lib|workspace|config)\}/g, (whole, name) => (folders[name] === undefined ? whole : folders[name]));
  }
  if (Array.isArray(value)) return value.map((entry) => replacePlaceholders(entry, folders));
  if (!isPlainObject(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, replacePlaceholders(entry, folders)]));
}

/** The default blocks of every library: the top-level config without the site-wide keys. */
function defaultBlocks(raw) {
  return Object.fromEntries(Object.entries(raw).filter(([key]) => !NOT_INHERITED.has(key) && !key.startsWith('$')));
}

/**
 * @param raw       the whole config
 * @param settings  the `libraries.settings.<package>` block, or undefined
 * @param folders   { lib, workspace, config } absolute folders
 * @returns the merged docs config of the library (the same shape as a one-library config)
 */
function mergeLibrarySettings(raw, settings = {}, folders = {}) {
  const own = Object.fromEntries(Object.entries(settings).filter(([key]) => !IDENTITY_KEYS.includes(key) && !key.startsWith('$')));
  const merged = mergeBlock(defaultBlocks(raw), own);
  const relations = mergeRelations(raw.relations, own.relations);
  if (relations) merged.relations = relations;
  return replacePlaceholders(merged, folders);
}

module.exports = { mergeLibrarySettings, mergeBlock, replacePlaceholders, LIBRARY_KEYS, SITE_KEYS, IDENTITY_KEYS };
