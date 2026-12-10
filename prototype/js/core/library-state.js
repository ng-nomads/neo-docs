// @ts-check
/*
 * The library data, the one app state, and the current value of every input. No DOM here.
 * One library: data/library.js sets window.NEO_LIBRARY before the modules run. More than one:
 * libraries/boot/boot-library.js loads the library of the address, then calls useLibrary() before
 * the shell starts. The maps stay the same objects (the dev reload and its check hook hold them).
 */
import { SITE } from './site-config.js';
import { PRESETS } from '../stage/mocks/presets.js';

/** The library on screen. */
export let LIB = /** @type {Library} */ (/** @type {unknown} */ (null));
export const BY_ID = /** @type {Map<string, Entry>} */ (new Map());
export const LIBRARY_EXAMPLES = /** @type {Map<string, Example>} */ (new Map());
export const LIBRARY_PATTERNS = /** @type {Map<string, Pattern>} */ (new Map());

/**
 * Makes a library the one on screen. The shell starts after this call.
 *
 * @param {Library} library
 * @returns {void}
 */
export function useLibrary(library) {
  LIB = library;
  const fill = (map, list) => { map.clear(); (list || []).forEach((one) => map.set(one.id, one)); };
  fill(BY_ID, library.entries);
  fill(LIBRARY_EXAMPLES, library.examples);
  fill(LIBRARY_PATTERNS, library.patterns);
}

if (window.NEO_LIBRARY) useLibrary(window.NEO_LIBRARY);

export const state = {
  id: null,
  view: 'overview',
  values: {}, // id -> { inputName: value }
  content: {}, // id -> projected content source
  events: [],
  apiTab: 'inputs',
  apiFilter: '',
  docIndex: 0,
  codeTab: 'html',
  codeOpen: true,
  sideTab: 'content',
  sample: {}, // id -> name of the sample set the values started from
  exampleTabs: {}, // example id -> 'component' or 'template'
  patternId: null, // the open pattern page (#/examples/<id>), else null
};

/**
 * Gives the label of a category.
 *
 * @param {string} category
 * @returns {string}
 */
export const categoryLabel = (category) => (SITE.categories[category] ? SITE.categories[category].label : category);
/**
 * "rich-textarea-input" -> "Rich textarea input".
 *
 * @param {string} folder
 * @returns {string}
 */
export const folderLabel = (folder) => (folder.charAt(0).toUpperCase() + folder.slice(1)).replace(/-/g, ' ');

/**
 * The story name when the story title gives one; else "TextInputComponent" -> "Text input".
 *
 * @param {Entry} entry
 * @returns {string}
 */
export function displayName(entry) {
  if (entry.title) return entry.title;
  const words = entry.className.replace(/(Component|Directive)$/, '').replace(/^ACME(?=[A-Z])/, '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(' ');
  return words.map((word, index) => (index === 0 || /^[A-Z]{2,}$/.test(word) ? word : word.toLowerCase())).join(' ');
}

/**
 * The control of an input comes from its type (extractor): boolean, number, text, options, json or none.
 *
 * @param {Input} input
 * @returns {string}
 */
export const inputKind = (input) => input.control || 'none';

function parseJsonDefault(text) {
  try { return JSON.parse(text.replace(/'/g, '"')); } catch { return undefined; }
}

/**
 * Converts a default expression from the source into a control value.
 *
 * @param {Input} input
 * @returns {unknown}
 */
export function parseDefault(input) {
  if (input.defaultValue !== undefined) return input.defaultValue;
  const source = input.default;
  const kind = inputKind(input);
  if (source === undefined || source === 'null' || source === 'undefined') return kind === 'boolean' ? false : '';
  if (kind === 'json') return parseJsonDefault(source) ?? '';
  if (source === 'true' || source === 'false') return source === 'true';
  if (/^-?\d+(\.\d+)?$/.test(source)) return Number(source);
  const quoted = source.match(/^(['"`])(.*)\1$/s);
  return quoted ? quoted[2] : source;
}

/** "errorMessage" -> "Error message": a readable sample for a required text input. */
const sampleText = (name) => (name.charAt(0).toUpperCase() + name.slice(1)).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/ [A-Z]/g, (word) => word.toLowerCase());

/**
 * A required input with no default starts with a sample, so the code that shows always compiles.
 * An input with no control uses the render sample of its type (library.json `sample`).
 *
 * @param {Input} input
 * @returns {unknown}
 */
export function requiredSample(input) {
  const kind = inputKind(input);
  if (kind === 'text') return sampleText(input.name);
  if (kind === 'number') return 0;
  if (kind === 'boolean') return false;
  if (kind === 'options') return input.options[0];
  return input.sample !== undefined ? input.sample : '';
}

/**
 * Named sample sets of the component (library data `anatomy.samples`). The first one is the start state.
 *
 * @param {Entry} entry
 * @returns {Record<string, Record<string, unknown>>}
 */
export const sampleSetsOf = (entry) => (entry.anatomy && entry.anatomy.samples) || {};

/**
 * Gives the current values of the inputs of a component. It creates them on the first call.
 *
 * @param {Entry} entry
 * @returns {Record<string, any>}
 */
export function valuesOf(entry) {
  if (!state.values[entry.id]) {
    const values = {};
    entry.inputs.forEach((input) => {
      const value = parseDefault(input);
      values[input.name] = input.required && value === '' ? requiredSample(input) : value;
    });
    const samples = sampleSetsOf(entry);
    const first = Object.keys(samples)[0];
    if (first) Object.assign(values, samples[first]);
    else Object.assign(values, (PRESETS[entry.id] || {}).values || {}, (window.NEO_SIDECARS || {})[entry.className]?.args || {});
    state.values[entry.id] = values;
    state.sample[entry.id] = first || '';
  }
  return state.values[entry.id];
}

/** Plain-text content of the first example (library data `anatomy.sampleContent`), for example a button label. */
function exampleContentOf(entry) {
  const contents = (entry.anatomy && entry.anatomy.sampleContent) || {};
  return contents[Object.keys(sampleSetsOf(entry))[0]];
}

/**
 * Gives the projected content of a component. It creates it on the first call.
 *
 * @param {Entry} entry
 * @returns {string}
 */
export function contentOf(entry) {
  const sidecar = (window.NEO_SIDECARS || {})[entry.className] || {};
  if (state.content[entry.id] === undefined) state.content[entry.id] = exampleContentOf(entry) ?? sidecar.content ?? ((PRESETS[entry.id] || {}).content || '');
  return state.content[entry.id];
}
