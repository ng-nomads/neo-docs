// @ts-check
/*
 * neo-docs dev only. The dev server adds this module to index.html; a build never has it.
 * Listens to the dev server (`/__neo-docs/events`, server-sent events), shows a small status
 * (dev-status.js: "Rebuilding…", "Updated", or the build errors as file:line), and applies updates
 * in place
 * (dev-reload.js). On a failed build the page keeps the last good preview.
 * Error text comes from the build output: it goes into text nodes only.
 * `window.neoDocsDev` is the hook of the live checks: they read and set shell state through it.
 */
import { BY_ID, valuesOf } from '../core/library-state.js';
import { LAYOUT_EDIT } from '../stage/layout-edit/edit-state.js';
import { wireGeometryOf } from '../stage/wires/wires.js';
import { componentBox } from '../stage/part-box.js';
import { liveSessionOf, syncLive } from '../stage/live/live-session.js';
import { showQualityStatus } from '../quality/quality-line.js';
import { applyDevUpdate, reloadQualityData } from './dev-reload.js';
import { DEV_STATUS, markDevState, showDevStatus } from './dev-status.js';

/** The server sends `ready` right after an `update`: then "Updated" stays. Else "Up to date" replaces "Rebuilding…". */
function onDevStatus(event) {
  DEV_STATUS.state = event.state;
  markDevState();
  const shown = DEV_STATUS.element && !DEV_STATUS.element.hidden ? DEV_STATUS.element.textContent : '';
  if (event.state === 'building') showDevStatus('Rebuilding…');
  else if (event.state === 'error') showDevStatus(`Build failed: ${event.errors.length} error${event.errors.length === 1 ? '' : 's'}. The last good preview stays.`, { errors: event.errors });
  else if (shown && !DEV_STATUS.isUpdating && !shown.startsWith('Updated')) showDevStatus('Up to date', { hideAfterMs: 1500 });
}

async function onDevUpdate(event) {
  DEV_STATUS.isUpdating = true;
  markDevState();
  try {
    await applyDevUpdate(event);
    showDevStatus('Updated', { hideAfterMs: 2000 });
  } catch (error) {
    showDevStatus(`Update failed: ${error.message}`);
  } finally {
    DEV_STATUS.isUpdating = false;
    DEV_STATUS.updates += 1;
    markDevState();
  }
}

const QUALITY_EVENTS = { applied: 0 };

/**
 * Quality progress and results (dev server `quality` events). They change only the Quality line
 * and the menu markers; the dev status pill stays quiet. `data-neo-quality` on <html> holds the
 * last state and the number of results applied (for the checks).
 */
async function onQualityEvent(event) {
  if (event.state === 'done') {
    await reloadQualityData().catch((error) => showQualityStatus(`Quality results did not load: ${error.message}`));
    QUALITY_EVENTS.applied += 1;
  } else {
    showQualityStatus(event.text);
  }
  document.documentElement.dataset.neoQuality = `${event.state} ${QUALITY_EVENTS.applied}`;
}
function connectDevEvents() {
  const source = new EventSource('/__neo-docs/events');
  source.onmessage = (message) => {
    const event = JSON.parse(message.data);
    if (event.type === 'status') onDevStatus(event);
    else if (event.type === 'update') onDevUpdate(event);
    else if (event.type === 'quality') onQualityEvent(event);
  };
  source.onerror = () => { if (source.readyState === EventSource.CONNECTING) showDevStatus('Dev server not reachable. Trying again…'); };
}
connectDevEvents();
Object.assign(window, { neoDocsDev: { BY_ID, valuesOf, liveSessionOf, syncLive, componentBox, wireGeometryOf, LAYOUT_EDIT, applyDevUpdate } });
