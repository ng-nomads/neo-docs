// @ts-check
/*
 * The live preview (PLAN.md 5.1 and 5.5): the real library component in a sandboxed iframe with an
 * opaque origin. The shell and the preview talk only by postMessage. The shell accepts a message
 * only when it comes from the iframe of a known session (event.source), and puts message text
 * into text nodes only.
 */
import { libraryHref, libraryQuery } from '../../core/site-scope.js';
import { $, esc } from '../../core/dom.js';
import { BY_ID, contentOf, displayName } from '../../core/library-state.js';
import { render } from '../../shell/app.js';
import { canvasQuery } from '../layers/canvas-control.js';
import { showInspector } from '../layers/inspector.js';
import { liveFormValue, liveInputs, logLiveOutput } from './live-values.js';
import { measureRequestOf } from './part-selectors.js';
import { trySampleValues } from './sample-values.js';
import { tryRescueValues } from './rescue-values.js';
import { anchorFrameTop, watchStageWidth } from './frame-anchor.js';

export { releaseFrameTop } from './frame-anchor.js';
import { hoverPart, stageScale } from '../part-box.js';
import { redrawStage, resolveParts } from '../stage.js';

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

function showLiveStatus(session, text) {
  const line = $('[data-live-status]', session.stage);
  if (!line) return;
  line.hidden = !text;
  line.textContent = text || '';
}

const LIVE_HANDLERS = {
  ready(session) {
    session.ready = true;
    clearTimeout(session.timer);
    showLiveStatus(session, '');
    syncLive(session);
  },
  rendered(session, data) {
    session.status = data.status;
    session.stage.dataset.liveStatus = data.status;
    if ((data.status === 'error' || data.status === 'empty') && tryRescueValues(session.entry, data.status)) return;
    if (data.status === 'empty' && trySampleValues(session.entry)) return;
    resolveParts(session.stage);
    redrawStage(session.stage);
  },
  output(session, data) { logLiveOutput(session.entry, String(data.name), data.payload); },
  parts(session, data) {
    session.rects = data.rects || {};
    session.box = data.box || null;
    session.slots = Array.isArray(data.slots) ? data.slots : [];
    session.axis = ['row', 'column', 'grid'].includes(data.axis) ? data.axis : 'row';
    const root = session.rects.root;
    if (session.status === 'ok' && root && Math.min(root.width, root.height) < 12 && trySampleValues(session.entry)) return;
    resolveParts(session.stage);
    redrawStage(session.stage);
  },
  size(session, data) {
    const height = Math.max(40, Math.min(1200, Number(data.height) || 0));
    if (session.hasHeight) anchorFrameTop(session);
    session.hasHeight = true;
    session.frame.style.height = `${height}px`;
    if (data.isCut) session.frame.classList.add('is-wide');
    requestAnimationFrame(() => redrawStage(session.stage));
  },
  hover(session, data) {
    const part = typeof data.part === 'string' ? data.part : null;
    session.stage.classList.toggle('is-over-component', !!part);
    hoverPart(session.stage, part);
  },
  inspect(session, data) { showInspector(session, data.box || null, !!data.altKey); },
  /** The "Open <parent>" link of the error card: only a known entry id. */
  'open-entry'(session, data) {
    if (typeof data.id === 'string' && BY_ID.has(data.id)) location.hash = libraryHref(`#/${data.id}/overview`);
  },
};

function onPreviewMessage(event) {
  for (const [frame, session] of LIVE.sessions) {
    if (!frame.isConnected) { clearTimeout(session.timer); LIVE.sessions.delete(frame); continue; }
    if (event.source !== frame.contentWindow) continue;
    const message = event.data;
    const answer = message && typeof message === 'object' && Object.hasOwn(LIVE_HANDLERS, message.type) ? LIVE_HANDLERS[message.type] : null;
    if (answer) answer(session, message);
    return;
  }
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
