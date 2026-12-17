/**
 * The code generator of the site (js/code-generator) for Node: the same code that the code viewer
 * shows. esbuild bundles the shell modules, and a vm runs them with the library as window.NEO_LIBRARY.
 */
const path = require('path');
const vm = require('vm');
const { requireTool } = require('../install/load-module.cjs');

const SITE_ROOT = path.join(__dirname, '../..');
const ENTRY = `
export { LIB, inputKind, valuesOf } from './js/core/library-state.js';
export { typescriptFor } from './js/code-generator/print-usage.js';
`;

/**
 * @param library        the parsed library.json
 * @param sidecarScript  the text of data/sidecars.js (it sets window.NEO_SIDECARS), or ''
 * @param projectRoot    a folder with esbuild, when neo-docs has no copy
 * @returns {{ LIB, inputKind, valuesOf, typescriptFor }}
 */
function loadGenerator(library, { sidecarScript = '', projectRoot = null } = {}) {
  const bundle = requireTool('esbuild', projectRoot).buildSync({
    stdin: { contents: ENTRY, resolveDir: SITE_ROOT, sourcefile: 'generator-entry.js' },
    bundle: true, format: 'iife', globalName: 'site', platform: 'neutral', write: false, logLevel: 'silent',
  });
  const context = { console, window: { NEO_LIBRARY: library } };
  vm.createContext(context);
  vm.runInContext(sidecarScript, context, { filename: 'sidecars.js' });
  vm.runInContext(`${bundle.outputFiles[0].text}\nthis.site = site;`, context, { filename: 'generator-entry.js' });
  return context.site;
}

module.exports = { loadGenerator };
