// @ts-check
/*
 * The quiet sample switcher in the stage foot: the named sample sets of the library data
 * (`anatomy.samples`). Picking one resets the inputs to their defaults, sets the sample's values
 * and draws the page again. Also the hint for notes the extractor picked by itself.
 */
import { parseDefault, sampleSetsOf, state, valuesOf } from '../core/library-state.js';
import { render } from '../shell/app.js';
import { inputOf } from './notes/anatomy-groups.js';
import { choiceHtml, selectHtml } from './notes/note-controls.js';

export const SAMPLE_INPUT = '__sample';

/**
 * Makes the HTML of the sample picker.
 *
 * @param {Entry} entry The component.
 * @returns {string} The HTML.
 */
export function samplePickerHtml(entry) {
  const names = Object.keys(sampleSetsOf(entry));
  if (names.length < 2) return '';
  valuesOf(entry);
  const input = /** @type {Input} */ ({ name: SAMPLE_INPUT, options: names });
  const labelId = `sample-${entry.id}-l`;
  const picker = names.length <= 3 ? choiceHtml(input, state.sample[entry.id], labelId) : selectHtml(input, state.sample[entry.id], labelId);
  return `<div class="sample-picker"><span class="ctl-label" id="${labelId}">Sample</span>${picker}</div>`;
}

/**
 * A hint when the notes were picked automatically (no @anatomy tags, no examples notes, no docs file).
 *
 * @param {Entry} entry The component.
 * @returns {string} The hint HTML, or an empty string.
 */
export function autoNotesHint(entry) {
  if (!entry.anatomy || entry.anatomy.source !== 'auto' || !entry.inputs.length) return '';
  return 'Notes picked automatically. Add <code>@anatomy</code> tags to choose them (docs/ANATOMY-TAGS.md).';
}

/**
 * Starts again from the defaults, then sets the values of the sample `name`.
 *
 * @param {Entry} entry The component.
 * @param {string} name The name of the sample.
 */
export function applySample(entry, name) {
  const sets = sampleSetsOf(entry);
  if (!sets[name]) return;
  delete state.values[entry.id];
  const values = valuesOf(entry);
  Object.keys(sets[Object.keys(sets)[0]]).forEach((key) => {
    const input = inputOf(entry, key);
    if (input) values[key] = parseDefault(input);
  });
  Object.assign(values, sets[name]);
  state.sample[entry.id] = name;
  render(false);
}
