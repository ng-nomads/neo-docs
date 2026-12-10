// @ts-check
/*
 * The fonts of the preview frames (PLAN.md "Preview fonts"). The build self-hosts the fonts of the
 * config in preview/fonts/ with a manifest (fonts.json). The shell has the same origin as those
 * files, so it fetches each file ONCE. A preview frame has an opaque origin and cannot fetch them
 * from a host with no CORS header, so it asks with `need-fonts`, and the shell posts the bytes
 * (ArrayBuffer, copied by postMessage). The frame decodes them before its app starts.
 * Why not let the frames load the files by URL when the host sends a CORS header: measured on the
 * acme-button page, that took 2.3-3.2 s against 0.6-1.4 s, because each opaque-origin frame fetches
 * and decodes every file again.
 * The shell answers only its own iframes (event.source). The fonts are public: no secret.
 */

const PREVIEW_FONTS = { files: null };

/** file name -> ArrayBuffer, fetched once. Empty when there is no manifest (a library with no fonts). */
function loadPreviewFonts() {
  if (!PREVIEW_FONTS.files) {
    // The manifest has no hash in its name: always ask the server (the font files are hashed).
    PREVIEW_FONTS.files = fetch('preview/fonts/fonts.json', { cache: 'no-cache' })
      .then((response) => (response.ok ? response.json() : { files: [] }))
      .then((manifest) => Promise.all((manifest.files || []).map(({ file }) =>
        fetch(`preview/fonts/${encodeURIComponent(file)}`).then((response) => response.arrayBuffer()).then((bytes) => [file, bytes]))))
      .then((pairs) => Object.fromEntries(pairs))
      .catch((error) => {
        console.warn(`neo-docs: the preview fonts did not load (${error.message}).`);
        return {};
      });
  }
  return PREVIEW_FONTS.files;
}

/**
 * Forgets the files, so the next request loads them again (dev server: new fonts in the config).
 *
 */
export function resetPreviewFonts() { PREVIEW_FONTS.files = null; }

const isOwnFrame = (source) => [...document.querySelectorAll('iframe')].some((frame) => frame.contentWindow === source);

async function onFontRequest(event) {
  if (!event.data || event.data.type !== 'need-fonts' || !isOwnFrame(event.source)) return;
  event.source.postMessage({ type: 'fonts', files: await loadPreviewFonts() }, '*');
}
/**
 * Answers the font requests of the preview frames, and starts loading the files at once.
 *
 */
export function startPreviewFonts() {
  window.addEventListener('message', onFontRequest);
  loadPreviewFonts();
}
