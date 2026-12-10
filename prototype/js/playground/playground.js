// @ts-check
/* Playground side panel: projected content, the events log, all inputs and the code. */
import { codeViewHtml } from '../code-viewer/code-section.js';
import { tint } from '../code-viewer/code-tint.js';
import { $, esc } from '../core/dom.js';
import { contentOf, displayName, state, valuesOf } from '../core/library-state.js';
import { SITE } from '../core/site-config.js';
import { bindAllInputs, render } from '../shell/app.js';
import { LIVE } from '../stage/live/live-session.js';
import { MOCKS } from '../stage/mocks/button-mock.js';
import { projectContent } from '../stage/mocks/project-content.js';
import { controlHtml } from '../stage/notes/note-controls.js';
import { stageHtml } from '../stage/stage.js';

function sideTabsHtml(entry) {
  const n = state.events.filter((e) => e.id === entry.id).length;
  const tab = (k, label, extra = '') => `<button role="tab" id="side-${k}" aria-selected="${state.sideTab === k}" aria-controls="sideBody" data-side-tab="${k}">${label}${extra}</button>`;
  return `<div class="tabs" role="tablist" aria-label="Playground panel">${tab('content', 'Content')}${tab('events', 'Events', `<span class="count" id="evCount">${n || ''}</span>`)}${tab('inputs', 'Inputs', `<span class="count">${entry.inputs.length}</span>`)}${tab('code', 'Code')}</div>`;
}

/**
 * Colours the projected content so the editor can show it.
 *
 * @param {string} src
 * @returns {string} HTML.
 */
export function highlightSource(src) {
  return tint(src, 'html') + '\n';
}

/**
 * Draws the list that tells where each part of the content goes.
 *
 * @param {Entry} entry
 * @returns {string} HTML.
 */
export function slotStatusHtml(entry) {
  const projected = projectContent(entry, contentOf(entry));
  const matched = Object.entries(projected.slots).map(([slot, texts]) => `<li class="ok"><span class="ms" aria-hidden="true">check_circle</span><span>Goes to slot <code>${esc(slot === 'default' ? 'default' : entry.slots.find((s) => s.name === slot)?.select || slot)}</code>: “${esc(texts.join(' '))}”</span></li>`);
  const unmatched = projected.unmatched.map((node) => `<li class="warn"><span class="ms" aria-hidden="true">error</span><span>${esc(node.what)} matches no slot. It is not shown.</span></li>`);
  return matched.concat(unmatched).join('') || '<li><span class="ms" aria-hidden="true">info</span><span>No projected content.</span></li>';
}

function contentPaneHtml(entry) {
  const slots = entry.slots.length
    ? entry.slots.map((s) => `<code>${esc(s.select || 'default')}</code>`).join(', ')
    : 'none. This component has no <code>&lt;ng-content&gt;</code>.';
  const hint = SITE.contentHints[entry.id] || '';
  return `<div class="side-pad">
    <p class="side-help">Write the content that goes between the tags.${hint}</p>
    <div class="editor"><pre aria-hidden="true" id="edTint">${highlightSource(contentOf(entry))}</pre>
      <textarea id="edArea" spellcheck="false" aria-label="Projected content" aria-describedby="slotStatus">${esc(contentOf(entry))}</textarea></div>
    <ul class="slot-status" id="slotStatus" aria-live="polite">${slotStatusHtml(entry)}</ul>
    <p class="slot-list">Slots of this component: ${slots}</p></div>`;
}

/**
 * Draws the log of the events of a component.
 *
 * @param {Entry} entry
 * @returns {string} HTML.
 */
export function eventsListHtml(entry) {
  const list = state.events.filter((e) => e.id === entry.id);
  if (!list.length) return `<div class="empty"><span class="ms" aria-hidden="true">bolt</span><h3>No events yet</h3><p>${!LIVE.failed || MOCKS[entry.id] ? 'Use the component on the stage. Its outputs show here.' : 'Emit an output below to see its payload.'}</p></div>`;
  const time = (d) => d.toTimeString().slice(0, 8) + '.' + String(d.getMilliseconds()).padStart(3, '0');
  return `<ul class="ev-log">${list.map((e) => `<li><span class="ev-time">${time(e.time)}</span><span class="ev-name">${esc(e.name)}</span><span class="ev-pay">${e.payload === undefined ? 'void' : esc(JSON.stringify(e.payload).replace(/([,:])(?=["{\[\dtfn])/g, '$1 '))}</span></li>`).join('')}</ul>`;
}

function eventsPaneHtml(entry) {
  const outs = entry.outputs;
  const fire = LIVE.failed && !MOCKS[entry.id] && outs.length
    ? `<div class="ev-fire"><p>The placeholder cannot emit. Send a sample instead:</p>${outs.map((o) => `<button class="btn" data-fire="${esc(o.name)}">${esc(o.name)}</button>`).join('')}</div>` : '';
  const none = !outs.length ? `<div class="empty"><span class="ms" aria-hidden="true">bolt</span><h3>No outputs</h3><p>${esc(displayName(entry))} has no outputs. Listen to native DOM events instead.</p></div>` : '';
  if (none) return none;
  return `<div class="ev-bar"><span class="grow">Outputs of ${esc(displayName(entry))}, newest first</span><button class="btn" data-act="clear-events"><span class="ms" aria-hidden="true">delete_sweep</span>Clear log</button></div>
    <div id="evList" class="ev-scroll">${eventsListHtml(entry)}</div>${fire}`;
}

function inputsPaneHtml(entry) {
  const values = valuesOf(entry);
  if (!entry.inputs.length) return '<div class="empty"><h3>No inputs</h3></div>';
  return `<div class="side-pad all-inputs" id="allInputs">${entry.inputs.map((input) => controlHtml(input, values[input.name], { scope: 'all' })).join('')}</div>`;
}

function sidePaneHtml(entry) {
  if (state.sideTab === 'events') return eventsPaneHtml(entry);
  if (state.sideTab === 'inputs') return inputsPaneHtml(entry);
  if (state.sideTab === 'code') return codeViewHtml(entry, true);
  return contentPaneHtml(entry);
}

/**
 * Re-draws only the side panel, so the live preview keeps its state.
 *
 * @param {Entry} entry
 * @returns {void}
 */
export function refreshSidePanel(entry) {
  const side = $('.play > .side');
  if (!side) { render(false); return; }
  side.innerHTML = `${sideTabsHtml(entry)}<div class="side-body" id="sideBody" role="tabpanel" aria-labelledby="side-${state.sideTab}">${sidePaneHtml(entry)}</div>`;
  if (state.sideTab === 'inputs') bindAllInputs(entry);
}

/**
 * Draws the Playground view: the stage and the side panel.
 *
 * @param {Entry} entry
 * @returns {string} HTML.
 */
export function playgroundHtml(entry) {
  return `<div class="play">${stageHtml(entry, 'play')}
    <aside class="card side" aria-label="Playground panel">${sideTabsHtml(entry)}<div class="side-body" id="sideBody" role="tabpanel" aria-labelledby="side-${state.sideTab}">${sidePaneHtml(entry)}</div></aside></div>`;
}

/**
 * A sample payload for the "emit" buttons of the placeholder.
 *
 * @param {Output} output
 * @returns {unknown}
 */
export function sampleFor(output) {
  if (output.type === 'void') return undefined;
  if (/^boolean/.test(output.type)) return true;
  if (/^number/.test(output.type)) return 1;
  if (/^string/.test(output.type)) return 'sample';
  return { type: output.type };
}
