/**
 * Starts the profile of one library in a preview of more than one library (docs/MULTI-LIBRARY.md 6.2):
 * its style bundle, its head, its fonts and its canvas. Each frame loads only the styles of its own
 * library (and of the libraries it uses), so a dark theme of one library never reaches a frame of
 * another library.
 *
 * It runs before the app code (the generated boot file imports it first), so:
 * - the font manifest is in place when boot/load-fonts.ts reads it;
 * - the style bundles are `<link>` tags; `profileReady()` resolves when they are loaded, and an app
 *   initializer waits for it, so the first render already has the library styles.
 */

/** What the preview needs to know about one library. Written by preview/tools/profiles/. */
export interface LibraryProfile {
  slug: string;
  /** The style bundles of the build, in load order (`lib-<slug>.css`). */
  styles: string[];
  /** The config head of the library (`preview.head`), and the non-font rules of its font stylesheets. */
  head: string;
  /** The self-hosted font manifest of the library (`fonts/fonts.json` form), or null. */
  fonts: unknown;
  canvas: { color: string; opacity: number };
}

let ready: Promise<void> = Promise.resolve();

/** A stylesheet link. Resolves when it is loaded, and also when it fails (the app then starts anyway). */
function addStyleLink(href: string): Promise<void> {
  return new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.dataset['neoLibraryStyle'] = '';
    link.addEventListener('load', () => resolve(), { once: true });
    link.addEventListener('error', () => {
      console.warn(`neo-docs preview: the library styles ${href} did not load.`);
      resolve();
    }, { once: true });
    document.head.append(link);
  });
}

/** The font manifest for boot/load-fonts.ts: one JSON script with the id `neo-fonts`. */
function setFontManifest(fonts: unknown): void {
  let script = document.getElementById('neo-fonts');
  if (!script) {
    script = document.createElement('script');
    script.setAttribute('type', 'application/json');
    script.id = 'neo-fonts';
    document.head.append(script);
  }
  script.textContent = JSON.stringify(fonts ?? null);
}

/** Applies the profile. Call it once, before the app starts. */
export function startProfile(profile: LibraryProfile): void {
  const root = document.documentElement;
  root.dataset['neoLibrary'] = profile.slug;
  root.style.setProperty('--neo-preview-canvas', profile.canvas.color);
  root.style.setProperty('--neo-preview-canvas-opacity', String(profile.canvas.opacity));
  if (profile.head) document.head.insertAdjacentHTML('beforeend', profile.head);
  setFontManifest(profile.fonts);
  ready = Promise.all(profile.styles.map(addStyleLink)).then(() => undefined);
}

/** Resolves when the style bundles of the profile are loaded (an app initializer waits for it). */
export function profileReady(): Promise<void> {
  return ready;
}
