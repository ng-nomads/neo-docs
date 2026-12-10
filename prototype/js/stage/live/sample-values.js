// @ts-check
/*
 * A component that renders nothing with its defaults gets sample values, once, where the type
 * makes that safe: text inputs with a telling name, string lists, lists of inline object types,
 * and a line of text for the default content slot. If it still shows nothing, the stage shows
 * the empty frame (empty-frame.js). Generic: only the input names and types are read.
 */
import { contentOf, inputKind, parseDefault, state, valuesOf } from '../../core/library-state.js';
import { render } from '../../shell/app.js';
import { isSameValue } from './live-values.js';

const SAMPLED = new Set();

/** @type {[RegExp, string][]} */
const TEXT_SAMPLES = [
  [/^sub-?title|caption/i, 'Supporting text'],
  [/title|heading|header/i, 'Sample title'],
  [/label|name|text$/i, 'Label'],
  [/message|content|description|body|summary/i, 'A short sample message.'],
  [/icon$/i, 'info'],
  [/link|href|url/i, '#'],
];

function sampleTextFor(input) {
  const hit = TEXT_SAMPLES.find(([test]) => test.test(input.name));
  return hit ? hit[1] : null;
}

/** `{ uid: string; label: string; count?: number; checked: boolean; }[]` -> the required fields. */
function inlineFields(type) {
  const body = type.match(/^\{([^{}]*)\}\[\]$/);
  if (!body) return null;
  return body[1].split(';').map((field) => field.trim().match(/^(\w+)(\?)?:\s*(.+)$/)).filter(Boolean)
    .filter(([, , optional]) => !optional).map(([, name, , fieldType]) => ({ name, type: fieldType.trim() }));
}

const ORDINALS = ['First', 'Second', 'Third'];

function sampleItem(fields, index) {
  const sample = {};
  for (const field of fields) {
    if (/^string\b/.test(field.type)) sample[field.name] = /^(u?id|key)$/i.test(field.name) ? `item-${index + 1}` : ORDINALS[index];
    else if (/^number\b/.test(field.type)) sample[field.name] = index + 1;
    else if (/^boolean\b/.test(field.type)) sample[field.name] = index === 0;
    else return null;
  }
  return sample;
}

/** A sample value for an input, or undefined when no safe sample exists. */
function emptySampleFor(input) {
  const type = String(input.type || '').replace(/^readonly\s+/, '').trim();
  if (inputKind(input) === 'text') return sampleTextFor(input) ?? undefined;
  if (/^(string\[\]|\(string \|[^)]*\)\[\])$/.test(type)) return ORDINALS.slice();
  const fields = inlineFields(type);
  if (!fields || !fields.length) return undefined;
  const items = ORDINALS.map((_, index) => sampleItem(fields, index));
  return items.every(Boolean) ? items : undefined;
}

/**
 * Called when the live preview reports "empty". Sets the samples on the inputs that still have
 * their default, and a line of default content, then draws the page again. True when it did.
 * /
 *
 * @param {Entry} entry The component.
 * @returns {boolean} True when it set a sample value.
 */
export function trySampleValues(entry) {
  if (SAMPLED.has(entry.id)) return false;
  SAMPLED.add(entry.id);
  const values = valuesOf(entry);
  let changed = 0;
  entry.inputs.forEach((input) => {
    const sample = emptySampleFor(input);
    if (sample === undefined || !isSameValue(values[input.name], parseDefault(input))) return;
    values[input.name] = sample;
    changed++;
  });
  const hasDefaultSlot = entry.slots.some((slot) => !slot.select);
  if (hasDefaultSlot && !contentOf(entry).trim()) { state.content[entry.id] = 'Sample content'; changed++; }
  if (changed) setTimeout(() => render(false));
  return changed > 0;
}
