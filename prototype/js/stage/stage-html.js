// @ts-check
/*
 * The markup of the anatomy stage: the notes, the centre (live preview or mock) and the foot.
 */
import { esc } from '../core/dom.js';
import { contentOf, displayName, valuesOf } from '../core/library-state.js';
import { canvasControlHtml } from './layers/canvas-control.js';
import { emptyFrameHtml } from './layers/empty-frame.js';
import { boxModelToggleHtml } from './layers/inspector.js';
import { LIVE, liveFrameHtml } from './live/live-session.js';
import { MOCKS } from './mocks/button-mock.js';
import { placeholderMock } from './mocks/placeholder-mock.js';
import { projectContent } from './mocks/project-content.js';
import { noteKeysOf } from './note-layout/saved-offsets.js';
import { anatomyOf, inputOf, stageValueOf } from './notes/anatomy-groups.js';
import { controlHtml } from './notes/note-controls.js';
import { autoNotesHint, samplePickerHtml } from './sample-picker.js';

export function stageMockHtml(entry, groups) {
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
