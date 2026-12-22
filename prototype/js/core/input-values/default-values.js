// @ts-check
/*
 * The start value of an input: the control kind, the parsed default and the sample of a required
 * input. No DOM here.
 */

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
