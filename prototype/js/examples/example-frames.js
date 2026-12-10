// @ts-check
/*
 * Iframes for examples (`?example=<id>`) and the variant grid (`?variants=<entry id>`). Each one is
 * the same sandboxed preview as the stage (opaque origin, postMessage only). The shell accepts a
 * message only from a frame it made (event.source) and uses only its height and status.
 */
import { libraryHref, libraryQuery } from '../core/site-scope.js';
import { $$, esc } from '../core/dom.js';
import { BY_ID, displayName, LIBRARY_PATTERNS } from '../core/library-state.js';
import { canvasQuery } from '../stage/layers/canvas-control.js';

const EXAMPLE_FRAME_LIMITS = { min: 48, max: 2400 };

function previewFrameHtml(query, title, className) {
  return `<iframe class="ex-frame ${className}" data-ex-frame data-waiting sandbox="allow-scripts" src="preview/index.html?${esc(query + libraryQuery() + canvasQuery())}" title="${esc(title)}"></iframe>`;
}

/**
 * Draws the iframe that shows one live example.
 *
 * @param {Example} example
 * @returns {string} HTML.
 */
export const exampleFrameHtml = (example) => previewFrameHtml(`example=${encodeURIComponent(example.id)}`, `Live example: ${example.title}`, 'is-example');
/**
 * Draws the iframe that shows the variant grid of a component.
 *
 * @param {Entry} entry
 * @returns {string} HTML.
 */
export const gridFrameHtml = (entry) => previewFrameHtml(`variants=${encodeURIComponent(entry.id)}`, `Variants of ${displayName(entry)}`, 'is-grid');

function onExampleFrameMessage(event) {
  const frame = $$('[data-ex-frame]').find((candidate) => candidate.contentWindow === event.source);
  const message = event.data;
  if (!frame || !message || typeof message !== 'object') return;
  if (message.type === 'size') {
    const height = Math.max(EXAMPLE_FRAME_LIMITS.min, Math.min(EXAMPLE_FRAME_LIMITS.max, Number(message.height) || 0));
    frame.style.height = `${height}px`;
  }
  if (message.type === 'rendered' && ['ok', 'empty', 'error'].includes(message.status)) frame.dataset.status = message.status;
  if (message.type === 'ready') frame.dataset.ready = 'true';
}
/**
 * Starts to listen for the messages of the example frames.
 *
 * @returns {void}
 */
export function startExampleFrames() {
  window.addEventListener('message', onExampleFrameMessage);
}

/**
 * Where an example lives: its pattern page or its component page, with the anchor of its card.
 *
 * @param {Example} example
 * @returns {string}
 */
export function exampleHref(example) {
  return libraryHref(example.owner.kind === 'pattern' ? `#/examples/${example.owner.patternId}` : `#/${example.owner.entryId}/overview`);
}

/**
 * "Text input" for a component owner, the pattern title for a pattern owner.
 *
 * @param {Example} example
 * @returns {string}
 */
export function exampleOwnerName(example) {
  if (example.owner.kind === 'pattern') return (LIBRARY_PATTERNS.get(example.owner.patternId) || {}).title || example.owner.patternId;
  const entry = BY_ID.get(example.owner.entryId);
  return entry ? displayName(entry) : example.owner.entryId;
}
