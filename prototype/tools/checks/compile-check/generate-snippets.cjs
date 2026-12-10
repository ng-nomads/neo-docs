/*
 * Runs the site's own code generator (js/code-generator) in Node and returns one TypeScript snippet per entry
 * and state: "default" (the state the page opens with) and "changed" (every input with a control changed).
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { readConfig } = require('../../../../preview/tools/read-config.cjs');

const SITE_ROOT = path.join(__dirname, '../../..');
/** The shell modules the snippets need. esbuild bundles them (and what they import) for Node. */
const ENTRY = `
export { LIB, inputKind, valuesOf } from './js/core/library-state.js';
export { typescriptFor } from './js/code-generator/print-usage.js';
`;

/** The site's code generator, run in a vm with the library data as window.NEO_LIBRARY. */
function loadSite() {
  const config = readConfig();
  const esbuild = require(path.join(config.libraryRoot, 'node_modules/esbuild'));
  const bundle = esbuild.buildSync({
    stdin: { contents: ENTRY, resolveDir: SITE_ROOT, sourcefile: 'snippet-entry.js' },
    bundle: true, format: 'iife', globalName: 'site', platform: 'neutral', write: false, logLevel: 'silent',
  });
  const context = { console, window: { NEO_LIBRARY: JSON.parse(fs.readFileSync(config.data, 'utf8')) } };
  vm.createContext(context);
  vm.runInContext(`${bundle.outputFiles[0].text}\nthis.site = site;`, context, { filename: 'snippet-entry.js' });
  return context.site;
}

/** The value a reader gets by changing the control once. */
function changedValue(site, input, value) {
  const kind = site.inputKind(input);
  if (kind === 'options') return value === input.options[input.options.length - 1] ? input.options[0] : input.options[input.options.length - 1];
  if (kind === 'boolean') return !value;
  if (kind === 'number') return value === 7 ? 8 : 7;
  if (kind === 'text') return 'x';
  if (kind === 'json') return input.sample;
  return value;
}

/**
 * `libraryDir` is used only for classes the package does not export: they are imported from their
 * file, so the rest of their snippet is still checked. The site itself shows a warning for them.
 */
function generateSnippets(libraryDir) {
  const site = loadSite();
  const importInternal = (entry) => path.join(libraryDir, entry.path.replace(/\.ts$/, ''));
  const snippets = [];
  for (const entry of site.LIB.entries) {
    snippets.push({ entry, state: 'default', code: site.typescriptFor(entry, { importInternal }) });
    const values = { ...site.valuesOf(entry) };
    entry.inputs.forEach((input) => { values[input.name] = changedValue(site, input, values[input.name]); });
    snippets.push({ entry, state: 'changed', code: site.typescriptFor(entry, { importInternal, values }) });
  }
  // C9: content with a backtick, `${` and a backslash must not break the TypeScript template literal.
  const textInput = site.LIB.entries.find((entry) => /-text-input$/.test(entry.id));
  if (textInput) {
    // A bare `{` in text is Angular block syntax, so `${...}` goes into an attribute value.
    const tag = `${textInput.id.slice(0, -'text-input'.length)}error`;
    const content = `<${tag} data-note="\${name}">Use \`name\` or a \\ sign</${tag}>`;
    snippets.push({ entry: textInput, state: 'escape', code: site.typescriptFor(textInput, { importInternal, content }) });
  }
  return snippets;
}

module.exports = { generateSnippets };
