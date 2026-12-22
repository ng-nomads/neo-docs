// @ts-check
/*
 * The anatomy stage: a paper canvas with the component in the centre, input notes left, right
 * (and above), hand-drawn wires between, and the measured layers (box model, slots) around it.
 */
import { $, $$ } from '../core/dom.js';
import { state, valuesOf } from '../core/library-state.js';
import { bindCanvasControl } from './layers/canvas-control.js';
import { bindBoxModelToggle } from './layers/inspector.js';
import { drawLayers } from './layers/layer-host.js';
import { liveSessionOf, startLive, syncLive } from './live/live-session.js';
import { patchField } from './mocks/patch-field.js';
import { bindMockEvents } from './mocks/text-input-events.js';
import { applySavedOffsets, runStageAddons } from './note-layout/saved-offsets.js';
import { anatomyOf } from './notes/anatomy-groups.js';
import { bindControls } from './notes/note-controls.js';
import { partBox } from './part-box.js';
import { applySample, SAMPLE_INPUT } from './sample-picker.js';
import { stageHtml, stageMockHtml } from './stage-html.js';
import { bindWireHover, drawWires } from './wires/wires.js';

export { stageHtml };

/**
 * Sends the new values and content to the live preview. With a mock: re-draws only the mock, then
 * the wires. A focused mock input is kept in place, so focus stays.
 * /
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {Entry} entry The component.
 */
export function refreshMock(stage, entry) {
  const session = liveSessionOf(stage);
  if (session) { syncLive(session); return; }
  const host = $('[data-mock]', stage);
  const html = stageMockHtml(entry, anatomyOf(entry).groups);
  const live = $('.m3-field input', host);
  if (live && document.activeElement === live) patchField(host, html, live);
  else host.innerHTML = html;
  resolveParts(stage);
  drawWires(stage);
}

/**
 * Each note points at the first visible part of its list.
 *
 * @param {HTMLElement} stage The .stage element.
 */
export function resolveParts(stage) {
  $$('.note', stage).forEach((note) => {
    const parts = note.dataset.parts.split(' ');
    const visible = parts.find((part) => partBox(stage, part));
    note.dataset.target = visible || (liveSessionOf(stage) ? 'root' : parts[0]);
  });
}

/**
 * Adds an output event to the event log. Nothing happens when the component has no such output.
 *
 * @param {Entry} entry The component.
 * @param {string} name The name of the output.
 * @param {unknown} payload The value of the event.
 */
export function emit(entry, name, payload) {
  if (!entry.outputs.some((output) => output.name === name)) return;
  state.events.unshift({ time: new Date(), id: entry.id, name, payload });
  window.dispatchEvent(new CustomEvent('neo-event'));
}

/**
 * Wires and layers follow every size change of the stage.
 *
 * @param {HTMLElement} stage The .stage element.
 */
export function redrawStage(stage) {
  drawLayers(stage);
  drawWires(stage);
}

/**
 * Connects the stage to the page: notes, wires, layers, mock and live preview.
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {Entry} entry The component.
 * @param {() => void} onValues Called after a value changes.
 */
export function bindStage(stage, entry, onValues) {
  resolveParts(stage);
  applySavedOffsets(stage, entry);
  bindControls(stage, entry, (name, value) => {
    if (name === SAMPLE_INPUT) { applySample(entry, /** @type {string} */ (value)); return; }
    valuesOf(entry)[name] = value;
    refreshMock(stage, entry);
    onValues();
  });
  bindWireHover(stage);
  bindBoxModelToggle(stage);
  bindCanvasControl(stage);
  if ($('[data-mock]', stage)) bindMockEvents(stage, entry);
  startLive(stage, entry);
  new ResizeObserver(() => redrawStage(stage)).observe(stage);
  document.fonts.ready.then(() => redrawStage(stage));
  runStageAddons(stage, entry);
}
