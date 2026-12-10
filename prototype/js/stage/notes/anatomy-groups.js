// @ts-check
/*
 * Which inputs the stage notes show. The library data gives them: `entry.anatomy.sections`
 * (from @anatomy tags, a sidecar, or picked automatically by the extractor). Each section names
 * its inputs, and optionally the parts its arrow aims at (resolved through the sidecar's
 * library-data anatomy.parts or the generic parts of the preview) and its side.
 */

/** A part guess for a section without `part`: from the kind of its first input. Ends at the component box. */
import { inputKind, parseDefault, valuesOf } from '../../core/library-state.js';
import { MOCKS } from '../mocks/button-mock.js';

const PART_GUESSES = [
  { part: 'icon', test: (input) => /icon/i.test(input.name) },
  { part: 'label button', test: (input) => /^(label|title|name|text|subtitle|heading|header|placeholder|caption|hint)/i.test(input.name) },
  { part: 'input choice button', test: (input) => inputKind(input) === 'boolean' && /disabled|readonly|required|checked|selected/i.test(input.name) },
];

function guessPart(entry, names) {
  const first = inputOf(entry, names[0]);
  const hit = first && PART_GUESSES.find((guess) => guess.test(first));
  return `${hit ? `${hit.part} ` : ''}root`;
}

/** The doc-only inputs (`anatomy.docArgs`): they change only the drawing, never the component. */
function docArgsOf(entry) {
  return ((entry.anatomy && entry.anatomy.docArgs) || []).map((arg) => ({ ...arg, isDocOnly: true }));
}

/**
 * The input (or doc-only input) with this name, or undefined.
 *
 * @param {Entry} entry The component.
 * @param {string} name The name of the input.
 * @returns {Input | undefined} The input.
 */
export function inputOf(entry, name) {
  return entry.inputs.find((input) => input.name === name) || docArgsOf(entry).find((input) => input.name === name);
}

/**
 * The value of an input on the stage. A doc-only input starts at its default.
 *
 * @param {Entry} entry The component.
 * @param {string} name The name of the input.
 * @returns {unknown} The value.
 */
export function stageValueOf(entry, name) {
  const values = valuesOf(entry);
  if (!(name in values)) {
    const input = inputOf(entry, name);
    if (input) values[name] = parseDefault(input);
  }
  return values[name];
}

/**
 * The notes of the stage. A section shows the inputs it names that exist; a section with none is left out.
 *
 * @param {Entry} entry The component.
 * @returns {{ groups: AnatomySection[], mock: Function | undefined }} The note groups and the mock of the component.
 */
export function anatomyOf(entry) {
  const sections = (entry.anatomy && entry.anatomy.sections) || [];
  const groups = sections.map((section, index) => {
    const inputs = section.inputs.filter((name) => inputOf(entry, name));
    return { title: section.title, inputs, part: section.part || guessPart(entry, inputs), side: section.side || (index % 2 ? 'right' : 'left') };
  });
  return { groups: groups.filter((group) => group.inputs.length), mock: MOCKS[entry.id] };
}
