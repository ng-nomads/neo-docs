/*
 * Runs the site's own code generator (js/code-generator) in Node and returns one TypeScript snippet per entry
 * and state: "default" (the state the page opens with) and "changed" (every input with a control changed).
 */
const fs = require('fs');
const path = require('path');
const { readConfig } = require('../../../../preview/tools/read-config.cjs');
const { loadGenerator } = require('../../llms/load-generator.cjs');

/** The site's code generator with the library data of the config. */
function loadSite() {
  const config = readConfig();
  return loadGenerator(JSON.parse(fs.readFileSync(config.data, 'utf8')), { projectRoot: config.libraryRoot });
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
