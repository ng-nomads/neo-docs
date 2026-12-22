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
import { LIVE } from '../stage/live/live-session.js';
import { resetPreviewFonts } from '../stage/live/preview-fonts.js';
import { reloadLayoutData, reloadLibraryData } from './dev-data-reload.js';
import { reloadPreviewFrames, renderRouteAgain } from './dev-frames.js';

export { reloadQualityData } from './dev-data-reload.js';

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
