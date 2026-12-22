// @ts-check
/*
 * Reads the hash of the address and shows the page that it names (component, example or other page).
 */
import { $ } from '../core/dom.js';
import { BY_ID, LIB, LIBRARY_PATTERNS, state } from '../core/library-state.js';
import { SITE } from '../core/site-config.js';
import { renderPattern } from '../examples/pattern-page.js';
import { removePresent } from '../present/present-mode.js';
import { scrollMainTo } from '../core/main-scroll.js';
import { isOtherView, markHeaderLinks, routeOtherPage } from './page-routes.js';
import { localHash } from '../core/site-scope.js';
import { needsOtherLibrary } from '../libraries/boot/boot-library.js';
import { render } from './page-render.js';

/** `#/examples/<id>` -> the pattern, or null. */
function readPatternHash() {
  const [, id] = localHash().match(/^#\/examples\/([^/]+)/) || [];
  return id && LIBRARY_PATTERNS.has(id) ? LIBRARY_PATTERNS.get(id) : null;
}

function readHash() {
  const [, id, view] = localHash().match(/^#\/([^/]+)\/?(overview|playground|present)?/) || [];
  const startId = BY_ID.has(SITE.defaultId) || !LIB.entries.length ? SITE.defaultId : LIB.entries[0].id;
  return { id: BY_ID.has(id) ? id : startId, view: view || 'overview' };
}

function routePattern(pattern) {
  removePresent();
  const isNew = state.patternId !== pattern.id;
  state.patternId = pattern.id;
  state.view = 'pattern';
  renderPattern(pattern);
  if (isNew) $('#main').scrollTop = 0;
  scrollToPendingAnchor();
}

/** A "Used in examples" link opens the page of the example and scrolls to its card. */
function scrollToPendingAnchor() {
  const id = state.pendingAnchor;
  state.pendingAnchor = null;
  if (id) requestAnimationFrame(() => scrollMainTo(document.getElementById(id)));
}

/**
 * Reads the hash of the address and shows the page that it names.
 *
 * @returns {void}
 */
export function route() {
  if (needsOtherLibrary()) { location.reload(); return; }
  routePage();
  markHeaderLinks();
}

function routePage() {
  if (routeOtherPage()) return;
  const pattern = readPatternHash();
  if (pattern) { routePattern(pattern); return; }
  state.patternId = null;
  if (isOtherView(state.view)) state.view = 'overview';
  const { id, view } = readHash();
  const wasOnSwitch = !!document.activeElement?.closest('.seg');
  const isNewEntry = id !== state.id;
  if (isNewEntry) { state.docIndex = 0; state.apiFilter = ''; state.apiTab = 'inputs'; }
  const isMoved = isNewEntry || view !== state.view;
  state.id = id;
  state.view = view;
  render(isMoved);
  scrollToPendingAnchor();
  const isFocusLost = !document.activeElement || document.activeElement === document.body;
  if (isMoved && !isNewEntry && (isFocusLost || wasOnSwitch)) $(`#tab-${view}`)?.focus();
}
