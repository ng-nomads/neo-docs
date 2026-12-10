// @ts-check
/*
 * Loads a data file of the site: a classic script from the same site (`script-src 'self'`) that sets
 * one `window.NEO_*` value. The shell never builds a script from text; it only adds a tag.
 */

const LOADING = /** @type {Map<string, Promise<void>>} */ (new Map());

/**
 * Adds a script tag and waits for it. A second call with the same URL gets the same promise while
 * it loads; after an error the next call tries again.
 *
 * @param {string} url
 * @returns {Promise<void>}
 */
export function loadScript(url) {
  if (LOADING.has(url)) return /** @type {Promise<void>} */ (LOADING.get(url));
  const promise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    script.onload = () => { script.remove(); resolve(undefined); };
    script.onerror = () => { script.remove(); reject(new Error(`The data file did not load (${url}).`)); };
    document.head.append(script);
  }).finally(() => LOADING.delete(url));
  LOADING.set(url, promise);
  return promise;
}

/**
 * Loads a data file again (dev reload): the URL gets a version, so the browser does not use its cache.
 *
 * @param {string} url
 * @returns {Promise<void>}
 */
export const reloadScript = (url) => loadScript(`${url}${url.includes('?') ? '&' : '?'}v=${Date.now()}`);
