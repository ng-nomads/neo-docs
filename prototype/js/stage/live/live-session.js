// @ts-check
/*
 * The live preview (PLAN.md 5.1 and 5.5): the real library component in a sandboxed iframe with an
 * opaque origin. The shell and the preview talk only by postMessage. The shell accepts a message
 * only when it comes from the iframe of a known session (event.source), and puts message text
 * into text nodes only.
 */
import { libraryQuery } from '../../core/site-scope.js';
import { $, esc } from '../../core/dom.js';
import { contentOf, displayName } from '../../core/library-state.js';
import { render } from '../../shell/app.js';
import { canvasQuery } from '../layers/canvas-control.js';
import { liveFormValue, liveInputs } from './live-values.js';
import { measureRequestOf } from './part-selectors.js';
import { watchStageWidth } from './frame-anchor.js';

export { releaseFrameTop } from './frame-anchor.js';
import { stageScale } from '../part-box.js';
import { onPreviewMessage } from './preview-messages/preview-handlers.js';

/**
 * A live preview session: one stage with its preview frame and the last measures.
 * @typedef {object} LiveSession
 * @property {HTMLElement} stage The .stage element.
 * @property {Entry} entry The component.
 * @property {HTMLIFrameElement} frame The preview frame.
 * @property {boolean} ready True after the preview sent `ready`.
 * @property {Record<string, import('../layers/layer-host.js').StageRect>} rects The part rects, in frame pixels.
 * @property {(import('../layers/box-model-layer.js').BoxModel & import('../layers/layer-host.js').StageRect) | null} box The box model of the component.
 * @property {import('../layers/caption-layout.js').SlotRect[]} slots The measured slots.
 * @property {string} axis The layout of the slots: row, column or grid.
 * @property {Set<string>} sent The names of the inputs sent to the preview.
 * @property {unknown} formValue The form value to send once.
 * @property {string | null} status The last render status of the preview.
 * @property {ReturnType<typeof setTimeout>} [timer] The load time-out.
 * @property {boolean} [hasHeight] True after the preview sent a height.
 * @property {(import('../layers/box-model-layer.js').BoxModel & import('../layers/layer-host.js').StageRect) | null} [inspect] The box that the inspector draws.
 */

export const LIVE = {
  /** True after the preview app did not load once. Then every stage uses the mocks. */
  failed: false,
  sessions: new Map(),
  loadTimeoutMs: 10000,
};

/**
 * Makes the HTML of the live preview frame.
 *
 * @param {Entry} entry The component.
 * @returns {string} The HTML.
 */
export function liveFrameHtml(entry) {
  const src = `preview/index.html?entry=${encodeURIComponent(entry.className)}${libraryQuery()}${canvasQuery()}`;
  return `<iframe class="live-frame" data-live-frame data-waiting sandbox="allow-scripts" src="${esc(src)}"
    title="Live preview of ${esc(displayName(entry))}"></iframe>
    <p class="live-status" data-live-status role="status"><span class="spin"></span>Loading the real component…</p>`;
}

/**
 * The session of a stage, or null when the stage shows a mock.
 *
 * @param {HTMLElement} stage The .stage element.
 * @returns {LiveSession | null} The session.
 */
export function liveSessionOf(stage) {
  for (const session of LIVE.sessions.values()) if (session.stage === stage) return session;
  return null;
}

/**
 * Sends a message to the preview frame, when the preview is ready.
 *
 * @param {import('./live-session.js').LiveSession} session The live session.
 * @param {Record<string, unknown>} message The message.
 */
export function postToPreview(session, message) {
  if (session.ready) session.frame.contentWindow.postMessage(message, '*');
}

/**
 * Sends the current values and content. Called on start and after each change in the notes or editor.
 *
 * @param {import('./live-session.js').LiveSession} session The live session.
 */
export function syncLive(session) {
  postToPreview(session, { type: 'measure', ...measureRequestOf(session.entry) });
  postToPreview(session, { type: 'set-inputs', inputs: liveInputs(session.entry, session.sent), formValue: session.formValue });
  session.formValue = undefined;
  postToPreview(session, { type: 'set-content', html: contentOf(session.entry) });
}

/**
 * A part rect from the preview, moved into page coordinates.
 *
 * @param {import('./live-session.js').LiveSession} session The live session.
 * @param {string} name The name of the part.
 * @returns {DOMRect | null} The rect in page pixels.
 */
export function liveRect(session, name) {
  const rect = session.rects[name];
  if (!rect || !session.frame.isConnected) return null;
  const frame = session.frame.getBoundingClientRect();
  const k = stageScale(session.stage);
  return new DOMRect(frame.left + rect.x * k, frame.top + rect.y * k, rect.width * k, rect.height * k);
}

/**
 * Listens to the messages of the stage preview frames.
 *
 */
export function startLiveSession() {
  window.addEventListener('message', onPreviewMessage);
}

/**
 * The preview app did not answer: show the mocks, marked as a fallback, on every stage.
 *
 * @param {import('./live-session.js').LiveSession} session The live session.
 */
export function fallBackToMocks(session) {
  if (session.ready || LIVE.failed) return;
  LIVE.failed = true;
  console.warn('neo-docs: the live preview did not load. The stage shows mocks.');
  render(false);
}

/**
 * Starts a live session for the stage.
 *
 * @param {HTMLElement} stage The .stage element.
 * @param {Entry} entry The component.
 */
export function startLive(stage, entry) {
  const frame = $('[data-live-frame]', stage);
  if (!frame) return;
  const session = { stage, entry, frame, ready: false, rects: {}, box: null, slots: [], axis: 'row', sent: new Set(), formValue: liveFormValue(entry), status: null };
  session.timer = setTimeout(() => fallBackToMocks(session), LIVE.loadTimeoutMs);
  frame.addEventListener('error', () => fallBackToMocks(session));
  LIVE.sessions.set(frame, session);
  watchStageWidth(session);
}
