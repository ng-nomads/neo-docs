/*
 * The markdown files next to a component, rendered, README first. Examples files (`*.examples.md`)
 * are read by the examples step, not here. A front-matter block is not shown.
 * A render is kept by file, while its text and the renderer are the same: two components in one
 * folder share their docs, and the dev extract worker reads the same files on each run. The render
 * has no options, so the same text always gives the same HTML.
 */
const fs = require('fs');
const path = require('path');
const { readFolderNames } = require('../select/skip-folders.cjs');

function kindOfDoc(fileName) {
  if (/\.adr\.md$/.test(fileName)) return 'Decision record';
  if (/changelog/i.test(fileName)) return 'Changelog';
  if (fileName === 'README.md') return 'Readme';
  if (/migration/i.test(fileName)) return 'Migration';
  return 'Notes';
}

function compareDocNames(first, second) {
  if (first === 'README.md') return -1;
  if (second === 'README.md') return 1;
  return first.localeCompare(second);
}

const renders = new Map();

/** renderMarkdown(source) of one file, kept while the text is the same. The table of contents is a new copy. */
function renderOnce(renderMarkdown, file, source) {
  const kept = renders.get(file);
  const render = kept && kept.source === source && kept.renderMarkdown === renderMarkdown ? kept.render : renderMarkdown(source);
  renders.set(file, { source, renderMarkdown, render });
  return { html: render.html, toc: render.toc.map((heading) => ({ ...heading })) };
}

function readDocs(folder, renderMarkdown) {
  const fileNames = readFolderNames(folder).filter((fileName) => fileName.endsWith('.md') && !fileName.endsWith('.examples.md')).sort(compareDocNames);
  return fileNames.map((fileName) => {
    const source = fs.readFileSync(path.join(folder, fileName), 'utf8').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
    const { html, toc } = renderOnce(renderMarkdown, path.join(folder, fileName), source);
    return { file: fileName, kind: kindOfDoc(fileName), words: source.split(/\s+/).length, html, toc };
  });
}

module.exports = { readDocs };
