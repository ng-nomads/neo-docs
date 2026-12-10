// @ts-check
/*
 * Component page sections from the examples data: "Variants" (one iframe renders the whole grid),
 * "Examples" (title, description, live render, code) and "Used in examples".
 */
import { libraryHref } from '../core/site-scope.js';
import { esc } from '../core/dom.js';
import { BY_ID, displayName, LIBRARY_EXAMPLES } from '../core/library-state.js';
import { exampleCodeHtml, exampleMocksHtml } from './example-code.js';
import { exampleFrameHtml, exampleHref, exampleOwnerName, gridFrameHtml } from './example-frames.js';

const sectionHead = (id, title, sub) => `<div class="section-head"><h2 id="${id}">${esc(title)}</h2>${sub ? `<span class="sub">${sub}</span>` : ''}</div>`;

function variantsSectionHtml(entry) {
  const variants = entry.variants;
  if (!variants) return '';
  const axes = variants.axes.map((axis) => `<code>${esc(axis.input)}</code>`).join(' × ');
  const from = variants.source === 'front-matter' ? 'axes from the examples file' : 'axes picked from the inputs';
  return `<section class="section" id="variants" aria-labelledby="variants-h">${sectionHead('variants-h', 'Variants', `${axes} · ${variants.cells} real renders · ${from}`)}
    <div class="card ex-grid-card">${gridFrameHtml(entry)}</div></section>`;
}

/** Links to the library components that an example uses (pattern pages show them). */
function usesHtml(example) {
  const entries = example.uses.map((id) => BY_ID.get(id)).filter(Boolean);
  if (!entries.length) return '';
  return `<p class="ex-uses"><span>Uses</span>${entries.map((entry) => `<a class="ex-chip" href="${libraryHref(`#/${esc(entry.id)}/overview`)}">${esc(displayName(entry))}</a>`).join('')}</p>`;
}

/**
 * Draws the card of one example: title, live render and code.
 *
 * @param {Example} example
 * @param {boolean} showUses True to list the components the example uses.
 * @returns {string} HTML.
 */
export function exampleCardHtml(example, showUses) {
  const description = example.descriptionHtml ? `<div class="ex-desc md">${example.descriptionHtml}</div>` : '';
  return `<article class="ex-card card" id="ex-${esc(example.id)}" aria-labelledby="ex-h-${esc(example.id)}">
    <header class="ex-head"><h3 id="ex-h-${esc(example.id)}">${esc(example.title)}</h3>
      <span class="ex-src" title="Source of this example">${esc(example.file.split('/').pop())}:${example.line}</span></header>
    ${description}${showUses ? usesHtml(example) : ''}
    <div class="ex-live">${exampleFrameHtml(example)}</div>
    ${exampleCodeHtml(example)}${exampleMocksHtml(example)}
  </article>`;
}

function examplesSectionHtml(entry) {
  const examples = (entry.examples || []).map((id) => LIBRARY_EXAMPLES.get(id)).filter(Boolean);
  const head = sectionHead('examples-h', 'Examples', examples.length ? `${examples.length} from <code>${esc(examples[0].file.split('/').pop())}</code>` : '');
  if (!examples.length) {
    const base = entry.path.split('/').pop().replace(/\.(component|directive)\.ts$/, '');
    return `<section class="section" id="examples" aria-labelledby="examples-h">${head}<div class="card ex-empty"><span class="ms" aria-hidden="true">add_notes</span>
      <p>No examples yet. Add <code>${esc(base)}.examples.md</code> next to the component with an <code>html example</code> block. Imports are found for you.</p></div></section>`;
  }
  return `<section class="section" id="examples" aria-labelledby="examples-h">${head}<div class="ex-list">${examples.map((example) => exampleCardHtml(example, false)).join('')}</div></section>`;
}

function usedInSectionHtml(entry) {
  const examples = (entry.usedInExamples || []).map((id) => LIBRARY_EXAMPLES.get(id)).filter(Boolean);
  if (!examples.length) return '';
  const rows = examples.map((example) => `<li><a href="${esc(exampleHref(example))}" data-ex-anchor="ex-${esc(example.id)}"><span class="ms" aria-hidden="true">${example.owner.kind === 'pattern' ? 'dashboard' : 'widgets'}</span>
    <span class="ex-used-title">${esc(example.title)}</span><span class="ex-used-owner">${esc(exampleOwnerName(example))}</span></a></li>`).join('');
  return `<section class="section" id="used-in" aria-labelledby="used-h">${sectionHead('used-h', 'Used in examples', `${examples.length} ${examples.length === 1 ? 'example uses' : 'examples use'} this component`)}
    <ul class="card ex-used">${rows}</ul></section>`;
}

/**
 * All example sections of a component page, in page order.
 *
 * @param {Entry} entry
 * @returns {string} HTML.
 */
export const exampleSectionsHtml = (entry) => variantsSectionHtml(entry) + examplesSectionHtml(entry) + usedInSectionHtml(entry);
