// @ts-check
/*
 * The bundle analysis on the site (the Bundle page). The tools add
 * `<meta name="neo-data-bundle" content="...">` only when `analyze.enabled` is true and there is an
 * analysis (analyze/site/bundle-data.cjs): its content is the URL of a classic script that sets
 * window.NEO_BUNDLE (a hashed file in a build, data/bundle.js in dev). No meta tag: no Bundle page.
 */

const LOAD = { data: /** @type {any} */ (null), loading: /** @type {Promise<any> | null} */ (null) };

/** @returns {HTMLMetaElement | null} */
const bundleMeta = () => document.querySelector('meta[name="neo-data-bundle"]');

/**
 * Tells if the site has the Bundle page.
 *
 * @returns {boolean}
 */
export const isBundleOn = () => Boolean(bundleMeta() && bundleMeta().content);

/**
 * The analysis when it is loaded, else null.
 *
 * @returns {any}
 */
export const loadedBundle = () => LOAD.data;

/**
 * Loads the analysis once. A second call gets the same promise; after an error the next call tries again.
 *
 * @returns {Promise<any>}
 */
export function loadBundle() {
  if (LOAD.data) return Promise.resolve(LOAD.data);
  if (LOAD.loading) return LOAD.loading;
  const url = bundleMeta() ? bundleMeta().content : '';
  LOAD.loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    script.onload = () => { script.remove(); resolve(undefined); };
    script.onerror = () => { script.remove(); reject(new Error(`The bundle analysis did not load (${url}).`)); };
    document.head.append(script);
  }).then(() => {
    const root = /** @type {any} */ (window);
    if (!root.NEO_BUNDLE || !Array.isArray(root.NEO_BUNDLE.chunks)) throw new Error('The bundle analysis file has no analysis in it.');
    LOAD.data = root.NEO_BUNDLE;
    return LOAD.data;
  }).finally(() => { LOAD.loading = null; });
  return LOAD.loading;
}
