// @ts-check
/*
 * Presentation mode (#/<id>/present): only the anatomy stage on the paper canvas, scaled up to
 * fill the screen with CSS zoom (the layout scales, text and the live component stay crisp).
 * A small title at the top left, the step line at the top right, a quiet control bar at the
 * bottom that fades after 2 s without pointer moves. Fullscreen when the browser allows it, else
 * the full window. Keys and steps: present-keys.js and present-steps.js.
 */
import { $ } from '../core/dom.js';
import { displayName, state } from '../core/library-state.js';
import { bindPresentBar } from './present-keys.js';
import { presentHtml } from './present-html.js';
import { startSteps } from './present-steps.js';
import { go } from '../shell/app.js';
import { onValues } from '../shell/page-events.js';
import { bindCanvasControl } from '../stage/layers/canvas-control.js';
import { bindStage, redrawStage } from '../stage/stage.js';

const PRESENT = { returnView: 'overview', isFullscreenOurs: false, idleTimer: 0 };
const PRESENT_IDLE_MS = 2000;
const PRESENT_BASE_WIDTH = 1120;

/**
 * Starts presenting `id`. Call it from a click or a key, so the browser allows fullscreen.
 *
 * @param {string | null} [id] The component to present. The open component by default.
 * @returns {void}
 */
export function enterPresent(id = state.id) {
  if (state.view !== 'present') PRESENT.returnView = state.view;
  const root = document.documentElement;
  if (root.requestFullscreen && !document.fullscreenElement) {
    root.requestFullscreen().then(() => { PRESENT.isFullscreenOurs = true; syncFullscreenButton(); }).catch(() => {});
  }
  go(id, 'present');
}

/**
 * Stops presenting and goes back to the view that was open before.
 *
 * @returns {void}
 */
export function exitPresent() {
  if (document.fullscreenElement) { PRESENT.isFullscreenOurs = false; document.exitFullscreen().catch(() => {}); }
  go(state.id, PRESENT.returnView === 'present' ? 'overview' : PRESENT.returnView);
}

/**
 * Draws presentation mode for `entry` over the whole window. The page behind stays empty.
 *
 * @param {Entry} entry
 * @returns {void}
 */
export function renderPresent(entry) {
  $('#page').innerHTML = '';
  removePresent();
  document.body.insertAdjacentHTML('beforeend', presentHtml(entry));
  document.body.classList.add('is-presenting');
  const layer = $('#present');
  const stage = $('.stage', layer);
  bindStage(stage, entry, () => onValues(entry));
  stage.classList.add('is-present');
  bindPresentBar(layer);
  bindCanvasControl($('.present-bar', layer));
  startSteps(stage);
  fitPresent();
  wakePresentBar();
  layer.addEventListener('pointermove', wakePresentBar);
  syncFullscreenButton();
  document.title = `Presenting ${displayName(entry)} · neo-docs`;
}

/**
 * Removes the presentation layer from the page.
 *
 * @returns {void}
 */
export function removePresent() {
  $('#present')?.remove();
  document.body.classList.remove('is-presenting');
}

/** Zooms the stage so it fills the canvas: as wide as it fits, never taller than the canvas. */
function fitPresent() {
  const canvas = $('.present-canvas');
  const stage = canvas && $('.stage', canvas);
  if (!stage) return;
  stage.style.zoom = '1';
  stage.style.width = `${PRESENT_BASE_WIDTH}px`;
  const room = canvas.getBoundingClientRect();
  const zoom = Math.max(0.5, Math.min(2.4, (room.width - 32) / stage.offsetWidth, (room.height - 16) / stage.offsetHeight));
  stage.style.zoom = String(Math.round(zoom * 100) / 100);
  redrawStage(stage);
}

/**
 * Shows the control bar again; it fades after 2 s without pointer moves (not while it has focus).
 *
 * @returns {void}
 */
export function wakePresentBar() {
  const layer = $('#present');
  if (!layer) return;
  layer.classList.remove('is-idle');
  clearTimeout(PRESENT.idleTimer);
  PRESENT.idleTimer = setTimeout(() => layer.isConnected && layer.classList.add('is-idle'), PRESENT_IDLE_MS);
}

/**
 * Switches the full screen on or off.
 *
 * @returns {void}
 */
export function toggleFullscreen() {
  if (document.fullscreenElement) { PRESENT.isFullscreenOurs = false; document.exitFullscreen().catch(() => {}); return; }
  document.documentElement.requestFullscreen?.().then(() => { PRESENT.isFullscreenOurs = true; }).catch(() => {});
}

function syncFullscreenButton() {
  const button = $('[data-present="fullscreen"]');
  if (!button) return;
  const isFull = !!document.fullscreenElement;
  $('.ms', button).textContent = isFull ? 'fullscreen_exit' : 'fullscreen';
  $('.pr-btn-text', button).textContent = isFull ? 'Exit full screen' : 'Full screen';
  button.hidden = !document.documentElement.requestFullscreen;
}

/** Esc in fullscreen is taken by the browser: when it ends our fullscreen, presenting ends too. */
function onFullscreenChange() {
  syncFullscreenButton();
  if (!document.fullscreenElement && PRESENT.isFullscreenOurs && state.view === 'present') { PRESENT.isFullscreenOurs = false; exitPresent(); }
  requestAnimationFrame(fitPresent);
}

/**
 * Starts to listen for the events of presentation mode.
 *
 * @returns {void}
 */
export function startPresentMode() {
  document.addEventListener('fullscreenchange', onFullscreenChange);
  window.addEventListener('resize', () => state.view === 'present' && fitPresent());
}
