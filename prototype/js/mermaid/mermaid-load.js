// @ts-check
/*
 * Loads Mermaid the first time a page has a diagram, never before: it is about 3 MB in about 100
 * files (tools/cli/site-build/mermaid-chunk.cjs). The entry is a same-origin ES module: its URL is
 * in `<meta name="neo-mermaid">` in a static build, else `data/mermaid/mermaid.js` (dev). The
 * module loads the parts of a diagram type only when a page draws that type.
 * Settings: `securityLevel: 'strict'` (labels are text, no click handlers, no HTML from the
 * source), no auto start, and the colours of the page theme (mermaid-theme.js).
 * Mermaid draws one diagram at a time, so the draws wait in one queue.
 */
import { diagramTheme } from './mermaid-theme.js';

const DEFAULT_URL = 'data/mermaid/mermaid.js';

const LOAD = { module: /** @type {Promise<any> | null} */ (null), queue: /** @type {Promise<unknown>} */ (Promise.resolve()), count: 0 };

/**
 * The absolute URL of the Mermaid entry. `import()` resolves a relative URL from the bundle file
 * (assets/), so the URL is made absolute from the page address first.
 *
 * @returns {string}
 */
function mermaidUrl() {
  const meta = /** @type {HTMLMetaElement | null} */ (document.querySelector('meta[name="neo-mermaid"]'));
  return new URL((meta && meta.content) || DEFAULT_URL, document.baseURI).href;
}

/**
 * Loads the module one time. After an error the next call tries again.
 *
 * @returns {Promise<any>} The mermaid API.
 */
function loadMermaid() {
  if (!LOAD.module) {
    LOAD.module = import(/* webpackIgnore: true */ mermaidUrl()).then((module) => module.default)
      .catch((error) => { LOAD.module = null; throw error; });
  }
  return LOAD.module;
}

/**
 * Draws one diagram with the theme of the page now. Resolves with the SVG text; rejects with the
 * parse error of Mermaid.
 *
 * @param {string} source
 * @returns {Promise<string>}
 */
export function drawDiagram(source) {
  const run = async () => {
    const mermaid = await loadMermaid();
    const theme = diagramTheme();
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', ...theme });
    LOAD.count += 1;
    const id = `neo-diagram-${LOAD.count}`;
    try {
      const { svg } = await mermaid.render(id, source);
      return svg;
    } finally {
      document.getElementById(id)?.remove();
      document.getElementById(`d${id}`)?.remove();
    }
  };
  const result = LOAD.queue.then(run, run);
  LOAD.queue = result.catch(() => undefined);
  return result;
}

/**
 * Tells if a load failed for the library itself (the file did not load), not for a diagram.
 *
 * @param {unknown} error
 * @returns {boolean}
 */
export const isLoadError = (error) => error instanceof TypeError && /import|module|fetch/i.test(String(error.message));
