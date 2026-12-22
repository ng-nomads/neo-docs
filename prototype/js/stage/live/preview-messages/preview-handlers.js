// @ts-check
/*
 * The handlers for the messages of the preview frame (PLAN.md 5.1 and 5.5). The shell accepts a
 * message only when it comes from the iframe of a known session (event.source).
 */
import { $ } from '../../../core/dom.js';
import { libraryHref } from '../../../core/site-scope.js';
import { BY_ID } from '../../../core/library-state.js';
import { showInspector } from '../../layers/inspector.js';
import { logLiveOutput } from '../live-values.js';
import { trySampleValues } from '../sample-values.js';
import { tryRescueValues } from '../rescue-values.js';
import { anchorFrameTop } from '../frame-anchor.js';
import { hoverPart } from '../../part-box.js';
import { redrawStage, resolveParts } from '../../stage.js';
import { LIVE, syncLive } from '../live-session.js';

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

export function onPreviewMessage(event) {
  for (const [frame, session] of LIVE.sessions) {
    if (!frame.isConnected) { clearTimeout(session.timer); LIVE.sessions.delete(frame); continue; }
    if (event.source !== frame.contentWindow) continue;
    const message = event.data;
    const answer = message && typeof message === 'object' && Object.hasOwn(LIVE_HANDLERS, message.type) ? LIVE_HANDLERS[message.type] : null;
    if (answer) answer(session, message);
    return;
  }
}
