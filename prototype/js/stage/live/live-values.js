// @ts-check
/*
 * Which input values go to the live preview. An optional input that still has its default is not
 * sent, so the component keeps its own default (PLAN.md 5.3). A required input is always sent.
 * Once an input was sent, it is sent on every change, so a reset to the default reaches the component.
 */
import { inputKind, parseDefault, state, valuesOf } from '../../core/library-state.js';
import { onValues } from '../../shell/page-events.js';
import { sidecarOf } from './part-selectors.js';

/**
 * Tells if two values are equal.
 *
 * @param {unknown} a The first value.
 * @param {unknown} b The second value.
 * @returns {boolean} True when they are equal.
 */
export const isSameValue = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Gives the input values to send to the live preview.
 *
 * @param {Entry} entry The component.
 * @param {Set<string>} sent The names of the inputs sent before.
 * @returns {Record<string, unknown>} The values, by input name.
 */
export function liveInputs(entry, sent) {
  const values = valuesOf(entry);
  const inputs = /** @type {Record<string, unknown>} */ ({});
  entry.inputs.forEach((input) => {
    const value = values[input.name];
    const isChanged = !isSameValue(value, parseDefault(input));
    if (!input.required && !isChanged && !sent.has(input.name)) return;
    if (inputKind(input) === 'none' && value === '') return;
    sent.add(input.name);
    inputs[input.name] = value;
  });
  return inputs;
}

/**
 * The start value of the form control (sidecar `formValue`), for components that are form controls.
 *
 * @param {Entry} entry The component.
 * @returns {unknown} The start value, or undefined.
 */
export function liveFormValue(entry) {
  if (!entry.isFormControl) return undefined;
  return entry.anatomy && entry.anatomy.formValue !== undefined ? entry.anatomy.formValue : sidecarOf(entry).formValue;
}

/**
 * A model() input tells its new value by `<name>Change` (for example showEditorChange when the
 * user opens the editor). The shell keeps that value, so a later set-inputs sends the value the
 * component has now and does not undo the user's change.
 */
function keepModelValue(entry, name, payload) {
  const model = entry.inputs.find((input) => input.kind === 'model' && `${input.name}Change` === name);
  if (!model || isSameValue(valuesOf(entry)[model.name], payload)) return;
  valuesOf(entry)[model.name] = payload;
  onValues(entry);
}

/**
 * An output from the real component goes into the events log. `form value` is the control value.
 *
 * @param {Entry} entry The component.
 * @param {string} name The name of the output.
 * @param {unknown} payload The value of the event.
 */
export function logLiveOutput(entry, name, payload) {
  keepModelValue(entry, name, payload);
  state.events.unshift({ time: new Date(), id: entry.id, name, payload });
  if (state.events.length > 500) state.events.length = 500;
  window.dispatchEvent(new CustomEvent('neo-event'));
}
