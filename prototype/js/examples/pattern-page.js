// @ts-check
/*
 * A pattern page (`#/examples/<id>`): the examples of one `*.examples.md` file that is not about a
 * single component, for example a form that composes several components.
 */
import { $, esc } from '../core/dom.js';
import { BY_ID, folderLabel, LIBRARY_EXAMPLES } from '../core/library-state.js';
import { exampleCardHtml } from './example-sections.js';

function patternHeadHtml(pattern) {
  const examples = pattern.examples.map((id) => LIBRARY_EXAMPLES.get(id)).filter(Boolean);
  const used = [...new Set(examples.flatMap((example) => example.uses))].map((id) => BY_ID.get(id)).filter(Boolean);
  return `<nav class="crumbs" aria-label="Breadcrumb"><span>Examples</span><span class="ms" aria-hidden="true">chevron_right</span><span>${esc(folderLabel(pattern.group))}</span>
      <span class="ms" aria-hidden="true">chevron_right</span><span aria-current="page">${esc(pattern.title)}</span></nav>
    <div class="page-head is-pattern"><h1>${esc(pattern.title)}</h1>
      <div class="page-meta"><span class="sel-name">${esc(pattern.file.split('/').pop())}</span><span class="dot">${examples.length} ${examples.length === 1 ? 'example' : 'examples'}</span>
        <span class="dot">${used.length} ${used.length === 1 ? 'component' : 'components'}</span></div>
      <p class="page-lead">A pattern composes several components with real Angular code. Copy the component file; the imports are complete.</p></div>`;
}

/**
 * Draws a pattern page and sets the title of the window.
 *
 * @param {Pattern} pattern
 * @returns {void}
 */
export function renderPattern(pattern) {
  const examples = pattern.examples.map((id) => LIBRARY_EXAMPLES.get(id)).filter(Boolean);
  const page = $('#page');
  page.classList.remove('is-play');
  page.innerHTML = `${patternHeadHtml(pattern)}<div id="view"><section class="section" aria-label="Examples"><div class="ex-list">${examples.map((example) => exampleCardHtml(example, true)).join('')}</div></section></div>`;
  document.title = `${pattern.title} · neo-docs`;
}
