// @ts-check
/* The Documentation section: markdown files next to the component, sanitized at extract time. */
import { $$, esc } from '../core/dom.js';
import { state } from '../core/library-state.js';
import { startDiagrams } from '../mermaid/mermaid-blocks.js';

const DOC_ICONS = { Changelog: 'history', 'Decision record': 'gavel' };
const WORDS_PER_MINUTE = 220;

function docFileHtml(doc, index, currentIndex) {
  const toc = index === currentIndex && doc.toc.length > 1
    ? `<ul class="doc-toc">${doc.toc.filter((heading) => heading.depth > 1).slice(0, 14).map((heading) => `<li class="d${heading.depth}"><a href="#" data-anchor="${esc(heading.id)}">${esc(heading.text)}</a></li>`).join('')}</ul>`
    : '';
  const minutes = Math.max(1, Math.round(doc.words / WORDS_PER_MINUTE));
  return `<button class="doc-file" data-doc="${index}" aria-current="${index === currentIndex}"><span class="ms" aria-hidden="true">${DOC_ICONS[doc.kind] || 'description'}</span><span class="f-name">${esc(doc.file)}</span><span class="f-meta">${doc.kind} · ${minutes} min read</span></button>${toc}`;
}

/**
 * Draws the Documentation section of the page.
 *
 * @param {Entry} entry
 * @returns {string} HTML.
 */
export function docsSectionHtml(entry) {
  const count = entry.docs.length;
  const head = `<div class="section-head"><h2 id="docs-h">Documentation</h2>${count ? `<span class="sub">${count} ${count === 1 ? 'file' : 'files'} next to the component</span>` : ''}</div>`;
  const fileName = entry.path.split('/').pop();
  if (!count) {
    const base = fileName.replace(/\.(component|directive)\.ts$/, '');
    return `<section class="section" id="docs" aria-labelledby="docs-h">${head}<div class="card empty"><span class="ms" aria-hidden="true">description</span>
      <h3>No documentation yet</h3><p>Add <code>README.md</code> or <code>${esc(base)}.md</code> next to <code>${esc(fileName)}</code>. It shows here on the next build.</p></div></section>`;
  }
  const currentIndex = Math.min(state.docIndex, count - 1);
  const files = entry.docs.map((doc, index) => docFileHtml(doc, index, currentIndex)).join('');
  return `<section class="section" id="docs" aria-labelledby="docs-h">${head}<div class="docs">
    <nav class="docs-rail" aria-label="Documentation files"><h3>Files</h3>${files}</nav>
    <article class="card md" id="mdBody">${entry.docs[currentIndex].html}</article></div></section>`;
}

/**
 * Draws the mermaid blocks of the rendered markdown as diagrams, and puts a Copy button on every
 * code block (also on the source of a diagram).
 *
 * @param {ParentNode} root
 * @returns {void}
 */
export function decorateMarkdown(root) {
  startDiagrams(root);
  $$('pre.code', root).filter((pre) => !pre.parentElement?.classList.contains('pre-wrap')).forEach((pre) => {
    const wrap = document.createElement('div');
    wrap.className = 'pre-wrap';
    pre.replaceWith(wrap);
    wrap.append(pre);
    wrap.insertAdjacentHTML('beforeend', '<button class="btn" data-act="copy-md"><span class="ms" aria-hidden="true">content_copy</span><span class="lbl">Copy</span></button>');
  });
}
