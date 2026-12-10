/*
 * Finds and reads the docs files (`*.docs.json`, one per component).
 * The path pattern comes from the neo-docs config: `docs.sidecars` (for example `docs/**\/*.docs.json`),
 * else `sidecars` (a folder). Paths are relative to the config file.
 */
const fs = require('fs');
const path = require('path');
const { listFiles } = require('../select/skip-folders.cjs');

const RESERVED_ANATOMY_KEYS = ['parts', 'groups'];

/** Every file below `folder`; node_modules and dot folders are not entered. */
const walk = (folder) => listFiles(folder);

const escapeRegex = (text) => text.replace(/[.+^${}()|[\]\\]/g, '\\$&');

/** The files that a pattern matches. A plain folder means every `*.docs.json` below it. */
function findSidecarFiles(configDir, pattern) {
  if (!pattern) return [];
  const absolute = path.resolve(configDir, pattern);
  if (!pattern.includes('*')) return walk(absolute).filter((file) => file.endsWith('.docs.json')).sort();
  const segments = absolute.split(path.sep);
  const wildcardAt = segments.findIndex((segment) => segment.includes('*'));
  const base = segments.slice(0, wildcardAt).join(path.sep);
  const source = escapeRegex(segments.slice(wildcardAt).join('/')).replace(/\*\*\//g, '(?:.*/)?').replace(/\*/g, '[^/]*');
  const matcher = new RegExp(`^${source}$`);
  return walk(base).filter((file) => matcher.test(path.relative(base, file).split(path.sep).join('/'))).sort();
}

/** One docs file in a fixed shape. `anatomy` entries that are arrays are the section map. */
function normalizeSidecar(raw) {
  const anatomy = raw.anatomy || {};
  const anatomyMap = Object.entries(anatomy).filter(([key, value]) => !RESERVED_ANATOMY_KEYS.includes(key) && Array.isArray(value));
  return {
    component: raw.component,
    sections: raw.sections || {},
    slots: raw.slots || [],
    samples: raw.samples || {},
    args: raw.args || {},
    content: raw.content,
    parts: anatomy.parts || {},
    formValue: raw.formValue,
    variants: raw.variants,
    anatomyMap,
    legacyGroups: Array.isArray(anatomy.groups) ? anatomy.groups : [],
  };
}

/** Class name -> normalized docs file. */
function readSidecars(configDir, config, gaps) {
  const pattern = (config.docs && config.docs.sidecars) || config.sidecars;
  const result = new Map();
  for (const file of findSidecarFiles(configDir, pattern)) {
    let raw;
    try { raw = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (error) { gaps.push(`${path.basename(file)}: not valid JSON (${error.message})`); continue; }
    if (!raw.component) { gaps.push(`${path.basename(file)}: "component" (the class name) is missing`); continue; }
    result.set(raw.component, { ...normalizeSidecar(raw), file: path.basename(file) });
  }
  return result;
}

module.exports = { readSidecars, findSidecarFiles, normalizeSidecar };
