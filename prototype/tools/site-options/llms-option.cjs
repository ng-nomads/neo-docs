/**
 * The `site.llms` option: true (default) or false.
 *
 *   "site": { "llms": false }
 *
 * When it is false, the build writes no files for AI tools (llms.txt, llms-full.txt, llms/) and the
 * dev server answers 404 for them. A wrong value stops the build with one sentence that names the key.
 */

/**
 * @param raw the `site.llms` value of the config
 * @returns {boolean} true when the site has the files for AI tools
 */
function readLlmsOption(raw) {
  if (raw === undefined) return true;
  if (typeof raw !== 'boolean') throw new Error('site.llms must be true or false.');
  return raw;
}

module.exports = { readLlmsOption };
