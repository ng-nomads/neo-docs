// @ts-check
/*
 * The HTML of presentation mode: the title, the step line, the stage canvas and the control bar.
 */
import { esc } from '../core/dom.js';
import { displayName } from '../core/library-state.js';
import { presentHelpHtml } from './present-keys.js';
import { boxModelToggleHtml } from '../stage/layers/inspector.js';
import { canvasControlHtml } from '../stage/layers/canvas-control.js';
import { stageHtml } from '../stage/stage.js';

function presentBarHtml() {
  const button = (act, icon, label, key) => `<button type="button" class="pr-btn" data-present="${act}" title="${label} (${key})"><span class="ms" aria-hidden="true">${icon}</span><span class="pr-btn-text">${label}</span></button>`;
  return `<div class="present-bar" role="toolbar" aria-label="Presentation">
    ${button('back', 'arrow_back', 'Back', '←')}${button('next', 'arrow_forward', 'Next', '→')}
    <span class="pr-sep" aria-hidden="true"></span>${canvasControlHtml()}${boxModelToggleHtml()}
    <span class="pr-sep" aria-hidden="true"></span>${button('fullscreen', 'fullscreen', 'Full screen', 'F')}${button('help', 'keyboard', 'Keys', '?')}${button('exit', 'close', 'Exit', 'Esc')}</div>`;
}

export function presentHtml(entry) {
  return `<div class="present" id="present" role="region" aria-label="Presenting ${esc(displayName(entry))}">
    <header class="present-head"><h1 class="present-name">${esc(displayName(entry))}</h1><code class="present-sel">${esc(entry.selector)}</code>
      <p class="present-step" id="presentStep" aria-live="polite"></p></header>
    <div class="present-canvas">${stageHtml(entry, 'show')}</div>
    ${presentBarHtml()}${presentHelpHtml()}</div>`;
}
