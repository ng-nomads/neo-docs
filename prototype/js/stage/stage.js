// @ts-check
/*
 * The anatomy stage: a paper canvas with the component in the centre, input notes left, right
 * (and above), hand-drawn wires between, and the measured layers (box model, slots) around it.
 */
import { $, $$, esc } from '../core/dom.js';
import { contentOf, displayName, state, valuesOf } from '../core/library-state.js';
import { bindCanvasControl, canvasControlHtml } from './layers/canvas-control.js';
import { emptyFrameHtml } from './layers/empty-frame.js';
import { bindBoxModelToggle, boxModelToggleHtml } from './layers/inspector.js';
import { drawLayers } from './layers/layer-host.js';
import { LIVE, liveFrameHtml, liveSessionOf, startLive, syncLive } from './live/live-session.js';
import { MOCKS } from './mocks/button-mock.js';
import { patchField } from './mocks/patch-field.js';
import { placeholderMock } from './mocks/placeholder-mock.js';
import { projectContent } from './mocks/project-content.js';
import { bindMockEvents } from './mocks/text-input-events.js';
import { applySavedOffsets, noteKeysOf, runStageAddons } from './note-layout/saved-offsets.js';
import { anatomyOf, inputOf, stageValueOf } from './notes/anatomy-groups.js';
import { bindControls, controlHtml } from './notes/note-controls.js';
import { partBox } from './part-box.js';
import { applySample, autoNotesHint, SAMPLE_INPUT, samplePickerHtml } from './sample-picker.js';
import { bindWireHover, drawWires } from './wires/wires.js';

function stageMockHtml(entry, groups) {
  const values = valuesOf(entry);
  const projected = projectContent(entry, contentOf(entry));
  const mock = MOCKS[entry.id];
  return mock ? mock(entry, values, projected) : placeholderMock(entry, values, projected, groups);
}

const NOTE_TILTS = [-1.2, 0.8, -0.6, 1.1, -0.9, 0.5];

function noteHtml(entry, group, index, scope, key) {
  const controls = group.inputs.map((name) => controlHtml(inputOf(entry, name), stageValueOf(entry, name), { scope })).join('');
  const tilt = NOTE_TILTS[index % NOTE_TILTS.length];
  return `<div class="note" data-note-key="${esc(key)}" data-target="${esc(group.part.split(' ')[0])}" data-parts="${esc(group.part)}" role="group" aria-label="${esc(group.title)}">
    <p class="note-title"><span style="--tilt:${tilt}deg">${esc(group.title)}</span></p>${controls}</div>`;
}

/** The real component in the live preview, or the mock when the preview did not load. */
function centerHtml(entry, groups) {
  if (!LIVE.failed) return `<div class="center" data-live>${liveFrameHtml(entry)}${emptyFrameHtml(entry)}</div>`;
  const badge = '<p class="mock-badge"><span class="ms" aria-hidden="true">warning</span>Mock (fallback). The live preview did not load.</p>';
  return `<div class="center has-badge">${badge}<div data-mock>${stageMockHtml(entry, groups)}</div></div>`;
}

function stageFootHtml(entry, shown, inPlay) {
  const tool = LIVE.failed ? '' : canvasControlHtml() + boxModelToggleHtml();
  const auto = autoNotesHint(entry);
  const count = entry.inputs.length ? `${auto || 'Each note sets the part its arrow points to.'} ${shown} of ${entry.inputs.length} inputs shown.` : 'This component has no inputs.';
  const all = inPlay ? `Show all ${entry.inputs.length} inputs` : `Edit all ${entry.inputs.length} inputs in Playground`;
  const link = entry.inputs.length ? `<button class="foot-link" data-act="all-inputs">${all}<span class="ms" aria-hidden="true">${inPlay ? 'tune' : 'arrow_forward'}</span></button>` : '';
  return `<span class="foot-start">${samplePickerHtml(entry)}<span class="hint">${count}</span></span><span class="foot-tools">${tool}${link}</span>`;
}

/**
 * Full stage markup. `scope` keeps control ids unique between views.
 *
 * @param {Entry} entry The component.
 * @param {string} scope A name that keeps the control ids unique.
 * @returns {string} The HTML.
 */
export function stageHtml(entry, scope) {
  const { groups } = anatomyOf(entry);
  const shown = groups.reduce((total, group) => total + group.inputs.filter((name) => !inputOf(entry, name).isDocOnly).length, 0);
  const keys = noteKeysOf(groups);
  const indexed = groups.map((group, index) => /** @type {[AnatomySection, number]} */ ([group, index]));
  const notesOn = (side) => indexed.filter(([group]) => (group.side || 'left') === side).map(([group, index]) => noteHtml(entry, group, index, scope, keys[index])).join('');
  const top = notesOn('top');
  return `<section class="stage" aria-label="Anatomy of ${esc(displayName(entry))}" data-scope="${scope}">
    <div class="anatomy-layer" aria-hidden="true"></div>
    <svg class="wires" aria-hidden="true"></svg>
    <div class="stage-grid">
      <div class="notes left">${notesOn('left')}</div>
      <div class="center-col">${top ? `<div class="notes top">${top}</div>` : ''}${centerHtml(entry, groups)}</div>
      <div class="notes right">${notesOn('right')}</div>
    </div>
    <div class="stage-foot">${stageFootHtml(entry, shown, scope === 'play')}</div>
  </section>`;
}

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
