// @ts-check
/*
 * The ```mermaid blocks of rendered markdown (guides and component docs). The extract keeps each one
 * as escaped text in `<pre class="code mermaid">`. Here each block becomes a figure:
 *   the diagram (an SVG from Mermaid), a "View source" switch, and the source as a code block
 *   (hidden while the diagram shows). If Mermaid cannot parse the source, the figure shows the
 *   source and one short error line.
 * The diagrams draw again when the theme or the accent changes. Mermaid loads only when a page has
 * a block (mermaid-load.js).
 */
import { $, $$, closest, esc } from '../core/dom.js';
import { drawDiagram, isLoadError } from './mermaid-load.js';
import { themeKey } from './mermaid-theme.js';

const DIAGRAMS = { isWatching: false, themeKey: '', timer: 0 };

/** On a narrow column a diagram keeps at least this width (or its own, if smaller) and scrolls. */
const MIN_WIDTH = 560;

/** "flowchart LR" -> "Flowchart diagram"; the first word of the source names the kind. */
function labelOf(source) {
  const word = (source.trim().match(/^[A-Za-z-]+/) || ['diagram'])[0].replace(/-beta$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return word === 'diagram' ? 'Diagram' : `${word.charAt(0).toUpperCase()}${word.slice(1)} diagram`;
}

/** Puts the figure in place of the block. The block moves into the source part of the figure. */
function buildFigure(pre) {
  const source = pre.textContent || '';
  const figure = document.createElement('figure');
  figure.className = 'diagram';
  figure.dataset.state = 'loading';
  figure.innerHTML = `<div class="diagram-canvas" role="img" aria-label="${esc(labelOf(source))}"><span class="diagram-wait">Drawing the diagram</span></div>
    <figcaption class="diagram-bar"><span class="diagram-error" role="status"></span>
      <button type="button" class="text-btn" data-act="diagram-source" aria-expanded="false"><span class="ms" aria-hidden="true">code</span><span class="lbl">View source</span></button></figcaption>
    <div class="diagram-source" hidden></div>`;
  pre.replaceWith(figure);
  $('.diagram-source', figure).append(pre);
  return figure;
}

/** Shows or hides the source of a figure. */
function showSource(figure, isShown) {
  $('.diagram-source', figure).hidden = !isShown;
  const button = $('[data-act="diagram-source"]', figure);
  button.setAttribute('aria-expanded', String(isShown));
  $('.lbl', button).textContent = isShown ? 'Hide source' : 'View source';
}

/** The first line of a Mermaid error, short. */
const errorLine = (error) => String((error && error.message) || error).split('\n').map((line) => line.trim()).find(Boolean)?.slice(0, 160) || 'Unknown error';

/** Draws one figure. A parse error leaves the source open with the error line. */
async function drawFigure(figure) {
  const source = $('pre', figure).textContent || '';
  try {
    const svg = await drawDiagram(source);
    $('.diagram-canvas', figure).innerHTML = svg;
    const drawing = $('.diagram-canvas svg', figure);
    const ownWidth = drawing ? parseFloat(drawing.style.maxWidth) : NaN;
    if (drawing && ownWidth > 0) drawing.style.minWidth = `${Math.min(ownWidth, MIN_WIDTH)}px`;
    figure.dataset.state = 'drawn';
    $('.diagram-error', figure).textContent = '';
  } catch (error) {
    figure.dataset.state = 'error';
    $('.diagram-canvas', figure).innerHTML = '';
    $('.diagram-error', figure).textContent = isLoadError(error) ? 'The diagram library did not load. The source shows below.' : `The diagram has an error: ${errorLine(error)}`;
    showSource(figure, true);
  }
}

/** Draws every figure in the page again with the new theme (only figures that drew before). */
function redrawForTheme() {
  const key = themeKey();
  if (key === DIAGRAMS.themeKey) return;
  DIAGRAMS.themeKey = key;
  $$('figure.diagram[data-state="drawn"]').forEach((figure) => { drawFigure(figure); });
}

/** One watcher for the whole page: the theme attributes and the system colour scheme. */
function watchTheme() {
  if (DIAGRAMS.isWatching) return;
  DIAGRAMS.isWatching = true;
  DIAGRAMS.themeKey = themeKey();
  const later = () => { clearTimeout(DIAGRAMS.timer); DIAGRAMS.timer = window.setTimeout(redrawForTheme, 60); };
  new MutationObserver(later).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-accent', 'style', 'class'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', later);
  document.addEventListener('click', (event) => {
    const button = closest(event.target, '[data-act="diagram-source"]');
    const figure = button && button.closest('figure.diagram');
    if (figure) showSource(figure, button.getAttribute('aria-expanded') !== 'true');
  });
}

/**
 * Makes each mermaid block in `root` a figure and draws it. Call it before the code blocks get
 * their Copy buttons, so the source block gets one too.
 *
 * @param {ParentNode} root
 * @returns {void}
 */
export function startDiagrams(root) {
  const blocks = $$('pre.mermaid', root).filter((pre) => !pre.closest('figure.diagram'));
  if (!blocks.length) return;
  watchTheme();
  const figures = blocks.map(buildFigure);
  figures.forEach((figure) => { drawFigure(figure); });
}
