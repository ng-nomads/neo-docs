// @ts-check
/*
 * When the live preview shows an error or nothing, the shell tries sample values once, so the stage
 * shows the real component instead of a card. Only inputs that still have no value change, so a
 * component that renders today never gets here. Generic: the samples come from library.json.
 *   - an input with no default that the extractor gave a render sample (from its type, or for an
 *     `any` input from the template, extract/types/) gets that sample;
 *   - for "nothing", an empty list gets its sample, an open or expanded state is set (a closed
 *     overlay or drawer shows nothing),
 *     and each content slot gets a line of sample content.
 */
import { contentOf, inputKind, state, valuesOf } from '../../core/library-state.js';
import { render } from '../../shell/app.js';

const RESCUED = new Set();
const OPEN_NAME = /(open|opened|expanded|visible|shown)$/i;
const OPEN_OPTION = /^(open|opened|expanded)$/i;

/** True when the input has no value yet: nothing, an empty text or null. */
const isUnset = (value) => value === undefined || value === null || value === '';

/** True for an empty list: a list input with the default `[]` renders nothing. */
const isEmptyList = (value) => Array.isArray(value) && !value.length;

/** A render sample that is safe to set: objects and lists, and text samples of key inputs. */
function renderSampleOf(input, value) {
  if (input.sample === undefined) return undefined;
  if (input.default !== undefined && !(isEmptyList(value) && Array.isArray(input.sample))) return undefined;
  const kind = inputKind(input);
  if (kind === 'none' || kind === 'text') return input.sample;
  return kind === 'json' && typeof input.sample === 'object' ? input.sample : undefined;
}

/** The value that opens the component, for an open-state input that is closed now. */
function openValueOf(input, value) {
  if (!OPEN_NAME.test(input.name) && !/State$/.test(input.name)) return undefined;
  if (inputKind(input) === 'boolean' && value === false && OPEN_NAME.test(input.name)) return true;
  const option = (input.options || []).find((candidate) => OPEN_OPTION.test(String(candidate)));
  return inputKind(input) === 'options' && option !== undefined && value !== option ? option : undefined;
}

/** The new value of one input, or undefined to keep it. */
function rescueValueOf(input, value, status) {
  const sample = renderSampleOf(input, value);
  if (sample !== undefined && (isUnset(value) || (status === 'empty' && isEmptyList(value)))) return sample;
  return status === 'empty' ? openValueOf(input, value) : undefined;
}

/** "[start]" -> `<div start>Start</div>`; "acme-x" -> `<acme-x>X</acme-x>`; the default slot -> text. */
function slotContent(select) {
  const first = (select || '').split(',')[0].trim();
  if (!first) return 'Sample content';
  const attribute = first.match(/^\[([\w-]+)\]$/);
  if (attribute) return `<div ${attribute[1]}>${attribute[1].charAt(0).toUpperCase()}${attribute[1].slice(1)}</div>`;
  const tag = first.match(/^[a-z][\w-]*$/);
  return tag ? `<${first}>${first.replace(/^[a-z0-9]+-/, '').replace(/-/g, ' ')}</${first}>` : '';
}

/**
 * Sets the samples for an entry whose preview shows an error or nothing, once, and draws the page
 * again. True when it changed a value.
 *
 * @param {Entry} entry The component.
 * @param {'error' | 'empty'} status The preview status.
 * @returns {boolean} True when it set a value.
 */
export function tryRescueValues(entry, status) {
  const key = `${entry.id}:${status}`;
  if (RESCUED.has(key)) return false;
  RESCUED.add(key);
  const values = valuesOf(entry);
  let changed = 0;
  entry.inputs.forEach((input) => {
    const next = rescueValueOf(input, values[input.name], status);
    if (next === undefined) return;
    values[input.name] = next;
    changed++;
  });
  if (status === 'empty' && entry.slots.length && !contentOf(entry).trim()) {
    const content = entry.slots.map((slot) => slotContent(slot.select)).join('\n');
    if (content) { state.content[entry.id] = content; changed++; }
  }
  if (changed) setTimeout(() => render(false));
  return changed > 0;
}
