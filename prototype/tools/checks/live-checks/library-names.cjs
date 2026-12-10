/**
 * The names of the library under test, read from its site data: the checks name no library.
 * PREFIX is the component prefix (the first part of most entry ids), IMPORT_NAME the package name.
 * Use it for ids and selectors: `${PREFIX}-button`, `component:${PREFIX}-text-input`.
 */
const { readConfig } = require('../../../../preview/tools/read-config.cjs');

const CONFIG = readConfig();
const ENTRIES = require(CONFIG.data).entries;

/** The first part of an entry id, the one most entries share. */
function mostCommonPrefix(ids) {
  const counts = new Map();
  ids.forEach((id) => counts.set(id.split('-')[0], (counts.get(id.split('-')[0]) || 0) + 1));
  return [...counts].sort((one, two) => two[1] - one[1])[0][0];
}

const PREFIX = mostCommonPrefix(ENTRIES.filter((entry) => entry.id.includes('-')).map((entry) => entry.id));
const IMPORT_NAME = CONFIG.raw.library.importName;

module.exports = { PREFIX, IMPORT_NAME };
