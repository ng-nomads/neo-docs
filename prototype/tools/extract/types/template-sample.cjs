/*
 * Samples for values typed `any` or `unknown`, read from the template. The type gives nothing, so
 * the template tells the shape, and only when it is safe:
 *   - `x[keyInput]`, with `keyInput` a string input with no default -> x = { <key>: <sample> } and
 *     keyInput = '<key>' (the key is the input name without "Key": cardLabelKey -> cardLabel);
 *   - `x.field` (not `x?.field`, which the component already guards) -> x = { field: <sample> }.
 * A method call (`x.run(`) means x is an object with code: no sample. Deterministic: the same
 * template always gives the same sample.
 */
const { makeText } = require('./type-sample.cjs');

const OPEN_TYPES = new Set(['any', 'unknown']);
const NUMBER_NAMES = /(count|total|number|amount|quantity|size|sum)$/i;
const escapeRegex = (text) => text.replace(/[$]/g, '\\$');

/** The reads of `name` in the template: keys (`name[key]`), fields (`name.field`) and method calls. */
function findReads(template, name) {
  const own = `(?<![\\w$.?])${escapeRegex(name)}`;
  const keys = [...template.matchAll(new RegExp(`${own}\\s*\\[\\s*([A-Za-z_$][\\w$]*)\\s*\\]`, 'g'))].map((match) => match[1]);
  const members = [...template.matchAll(new RegExp(`${own}\\.([A-Za-z_$][\\w$]*)(\\s*\\()?`, 'g'))];
  return {
    keys: [...new Set(keys)],
    fields: [...new Set(members.filter((match) => !match[2]).map((match) => match[1]))],
    hasCalls: members.some((match) => match[2]),
  };
}

/** "cardLabelKey" -> "cardLabel". */
const keyNameOf = (inputName) => inputName.replace(/(Key|Field|Property)$/, '') || inputName;

const valueFor = (settings, fieldName) => (NUMBER_NAMES.test(fieldName) ? settings.number : makeText(settings, fieldName));

/**
 * The sample of one open-typed value. `keyInputs` maps a property name to a string input that can
 * hold a key; each key input that is used gets its `sample` (the key).
 */
function sampleFromReads(template, property, keyInputs, settings) {
  const reads = findReads(template, property);
  if (reads.hasCalls) return undefined;
  const sample = {};
  for (const keyProperty of reads.keys) {
    const keyInput = keyInputs.get(keyProperty);
    if (!keyInput) continue;
    const keyName = keyNameOf(keyInput.name);
    keyInput.sample = keyName;
    sample[keyName] = valueFor(settings, keyName);
  }
  reads.fields.forEach((field) => { if (!(field in sample)) sample[field] = valueFor(settings, field); });
  return Object.keys(sample).length ? sample : undefined;
}

/** Adds `sample` to each `any` / `unknown` input with no default that the template reads. */
function addTemplateSamples(inputs, template, settings = {}) {
  if (!template) return;
  const full = { string: 'Sample text', number: 1, ...settings };
  const keyInputs = new Map(inputs.filter((input) => input.control === 'text' && input.default === undefined).map((input) => [input.property, input]));
  for (const input of inputs) {
    if (!OPEN_TYPES.has(input.type) || input.default !== undefined || input.sample !== undefined) continue;
    const sample = sampleFromReads(template, input.property, keyInputs, full);
    if (sample) input.sample = sample;
  }
}

module.exports = { addTemplateSamples, sampleFromReads, findReads };
