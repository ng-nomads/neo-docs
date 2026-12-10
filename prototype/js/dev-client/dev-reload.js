// @ts-check
/*
 * neo-docs dev only. dev-client.js loads it; a build never has it.
 * Updates the open page in place after a rebuild, with no page reload:
 * - new data: loads data/library.js (more than one library: data/site.js and the library file of
 *   the library on screen) and data/sidecars.js again, puts the new data into the
 *   objects the shell already holds, and renders the current route again. The guides are loaded
 *   again first when a guide route is open, so the guide changes in place with no loading state;
 * - new preview only: loads each preview frame again; the shell page stays as it is;
 * - new layout (a saved note layout): loads data/layout.js again and moves the notes of every
 *   stage in place. A stage in layout edit mode keeps its draft.
 * - new quality results: loads data/library.js again and takes only the `quality` fields, then
 *   draws the Quality line and the menu markers again. The page itself is not drawn again.
 * The route, the scroll position, the note values (state.values), the content, the event log
 * and the Box model switch stay, because they live in the shell state, not in the data.
 */
import { $, $$ } from '../core/dom.js';
import { BY_ID, LIB, LIBRARY_EXAMPLES, LIBRARY_PATTERNS, state } from '../core/library-state.js';
import { refreshQuality } from '../quality/quality-line.js';
import { route } from '../shell/app.js';
import { fallBackToMocks, LIVE } from '../stage/live/live-session.js';
import { liveFormValue } from '../stage/live/live-values.js';
import { SIDECARS } from '../stage/live/part-selectors.js';
import { resetPreviewFonts } from '../stage/live/preview-fonts.js';
import { applySavedOffsets, SAVED_LAYOUT } from '../stage/note-layout/saved-offsets.js';
import { redrawStage } from '../stage/stage.js';
import { refreshNavigation } from '../navigation/menu/nav-menu.js';
import { forgetGuides } from '../guides/guide-load.js';
import { preloadOpenGuide } from '../guides/guide-route.js';
import { isMultiLibrary, libraryDataUrl } from '../core/site-scope.js';

const DEV_RELOAD = { scrollHoldMs: 2000 };

function loadDataScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `${src}?v=${Date.now()}`;
    script.onload = () => { script.remove(); resolve(); };
    script.onerror = () => { script.remove(); reject(new Error(`${src} did not load`)); };
    document.head.append(script);
  });
}

/** Replaces the content of a shell object (the shell holds it in a const) with the next value. */
function replaceContent(target, next) {
  Object.keys(target).forEach((key) => delete target[key]);
  Object.assign(target, next);
}

function resetMap(map, list) {
  map.clear();
  (list || []).forEach((item) => map.set(item.id, item));
}

async function reloadLibraryData() {
  const held = { library: LIB, sidecars: SIDECARS };
  if (isMultiLibrary()) await loadDataScript('data/site.js');
  await loadDataScript(libraryDataUrl());
  await loadDataScript('data/sidecars.js');
  replaceContent(held.library, window.NEO_LIBRARY);
  replaceContent(held.sidecars, window.NEO_SIDECARS || {});
  window.NEO_LIBRARY = held.library;
  window.NEO_SIDECARS = held.sidecars;
  resetMap(BY_ID, LIB.entries);
  resetMap(LIBRARY_EXAMPLES, LIB.examples);
  resetMap(LIBRARY_PATTERNS, LIB.patterns);
  $('#libName').textContent = LIB.name;
  $('#libVer').textContent = `v${LIB.version}`;
  refreshNavigation();
  forgetGuides();
  await preloadOpenGuide().catch(() => undefined);
}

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
function renderRouteAgain() {
  const top = $('#main').scrollTop;
  LIVE.failed = false;
  route();
  holdScroll(top);
}

/** Loads every preview frame again (new preview build). The live session sends its values again on `ready`. */
function reloadPreviewFrames() {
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

/** Loads the saved layout again and puts the notes of each stage at their saved offsets. */
async function reloadLayoutData() {
  const held = SAVED_LAYOUT;
  await loadDataScript('data/layout.js');
  replaceContent(held, window.NEO_LAYOUT || {});
  window.NEO_LAYOUT = held;
  $$('.stage').forEach((stage) => {
    const entry = BY_ID.get(state.id);
    if (!entry || stage.classList.contains('is-editing')) return;
    applySavedOffsets(stage, entry);
    redrawStage(stage);
  });
}

/**
 * New quality results (a `quality` event with state 'done'): takes the quality fields of the new
 * library data into the data the shell holds.
 *
 * @returns {Promise<void>}
 */
export async function reloadQualityData() {
  const held = LIB;
  await loadDataScript(libraryDataUrl());
  const next = window.NEO_LIBRARY;
  window.NEO_LIBRARY = held;
  const byId = new Map(next.entries.map((entry) => [entry.id, entry]));
  held.quality = next.quality;
  held.entries.forEach((entry) => {
    const quality = byId.get(entry.id)?.quality;
    if (quality) entry.quality = quality;
    else delete entry.quality;
  });
  refreshQuality();
}

/**
 * `update` event of the dev server: { data, preview, fonts, layout }.
 *
 * @param {{ data?: boolean, preview?: boolean, fonts?: boolean, layout?: boolean }} update
 * @returns {Promise<void>}
 */
export async function applyDevUpdate(update) {
  if (update.fonts) resetPreviewFonts();
  if (update.layout) await reloadLayoutData();
  if (update.data) {
    await reloadLibraryData();
    renderRouteAgain();
  } else if (LIVE.failed) {
    renderRouteAgain(); // the stage shows mocks after a broken preview: render it live again
  } else if (update.preview || update.fonts) {
    reloadPreviewFrames();
  }
}
