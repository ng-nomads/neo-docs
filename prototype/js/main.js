// @ts-check
/*
 * The one entry of the shell page (index.html loads it as a module). Read this file first.
 *
 * The data scripts (data/library.js, data/sidecars.js, data/layout.js) are classic scripts that
 * set window.NEO_LIBRARY, window.NEO_SIDECARS, window.NEO_PREVIEW and window.NEO_LAYOUT. They run
 * before this module, because a module script waits until the page is parsed.
 * A site with more than one library: data/library.js is the site index (window.NEO_SITE), and
 * libraries/boot/boot-library.js loads the library of the address before the shell starts.
 *
 * Each feature folder adds its global listeners in a start function. They run here, in this order:
 * the order matters only where two listeners hear the same event.
 *
 * Dev only: `neo-docs dev` adds two more modules after this one (js/stage/layout-edit/edit-mode.js
 * and js/dev-client/dev-client.js). The static build bundles only this entry, so it has no dev code.
 */
import { startExampleFrames } from './examples/example-frames.js';
import { startPresentKeys } from './present/present-keys.js';
import { startPresentMode } from './present/present-mode.js';
import { startQuality } from './quality/quality-line.js';
import { startApp } from './shell/app.js';
import { bootLibrary } from './libraries/boot/boot-library.js';
import { startFrameReveal } from './stage/live/frame-reveal.js';
import { startLiveSession } from './stage/live/live-session.js';
import { startPreviewFonts } from './stage/live/preview-fonts.js';
import { startSelectLists } from './stage/notes/select-list.js';

// One library: nothing to wait for, so the shell starts in this same task, as before.
const libraryLoad = bootLibrary();
if (libraryLoad) await libraryLoad;

startPreviewFonts();
startFrameReveal();
startLiveSession();
startSelectLists();
startPresentKeys();
startPresentMode();
startExampleFrames();
startQuality();
startApp();
