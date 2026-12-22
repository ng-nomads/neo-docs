// @ts-check
/*
 * neo-docs dev only. Loads the library data, the saved layout and the quality results again and
 * puts them into the objects that the shell already holds.
 */
import { $, $$ } from '../core/dom.js';
import { BY_ID, LIB, LIBRARY_EXAMPLES, LIBRARY_PATTERNS, state } from '../core/library-state.js';
import { refreshQuality } from '../quality/quality-line.js';
import { SIDECARS } from '../stage/live/part-selectors.js';
import { applySavedOffsets, SAVED_LAYOUT } from '../stage/note-layout/saved-offsets.js';
import { redrawStage } from '../stage/stage.js';
import { refreshNavigation } from '../navigation/menu/nav-menu.js';
import { forgetGuides } from '../guides/guide-load.js';
import { preloadOpenGuide } from '../guides/guide-route.js';
import { isMultiLibrary, libraryDataUrl } from '../core/site-scope.js';
import { loadDataScript, replaceContent, resetMap } from './dev-data-load.js';

export async function reloadLibraryData() {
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

/** Loads the saved layout again and puts the notes of each stage at their saved offsets. */
export async function reloadLayoutData() {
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
