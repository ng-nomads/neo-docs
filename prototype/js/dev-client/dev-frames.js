// @ts-check
/*
 * neo-docs dev only. Draws the route again and loads the preview frames again after a rebuild.
 */
import { $ } from '../core/dom.js';
import { route } from '../shell/app.js';
import { fallBackToMocks, LIVE } from '../stage/live/live-session.js';
import { liveFormValue } from '../stage/live/live-values.js';

const DEV_RELOAD = { scrollHoldMs: 2000 };

/** Keeps the main column at `top` while the new frames grow, until the reader scrolls. */
function holdScroll(top) {
  const main = $('#main');
  let isHeld = true;
  const release = () => { isHeld = false; };
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach((name) => main.addEventListener(name, release, { once: true, passive: true }));
  const until = Date.now() + DEV_RELOAD.scrollHoldMs;
  const keep = () => {
    if (!isHeld || Date.now() > until) return;
    if (Math.abs(main.scrollTop - top) > 1) main.scrollTop = top;
    requestAnimationFrame(keep);
  };
  keep();
}

/** Renders the current route again (new data), at the same scroll position. */
export function renderRouteAgain() {
  const top = $('#main').scrollTop;
  LIVE.failed = false;
  route();
  holdScroll(top);
}

/** Loads every preview frame again (new preview build). The live session sends its values again on `ready`. */
export function reloadPreviewFrames() {
  LIVE.failed = false;
  /** @type {NodeListOf<HTMLIFrameElement>} */ (document.querySelectorAll('iframe[data-live-frame], iframe[data-ex-frame]')).forEach((frame) => {
    const session = LIVE.sessions.get(frame);
    if (session) {
      Object.assign(session, { ready: false, sent: new Set(), formValue: liveFormValue(session.entry) });
      clearTimeout(session.timer);
      session.timer = setTimeout(() => fallBackToMocks(session), LIVE.loadTimeoutMs);
    }
    clearTimeout(frame.revealTimer);
    frame.revealTimer = 0;
    frame.setAttribute('data-waiting', '');
    frame.src = frame.getAttribute('src');
  });
}
