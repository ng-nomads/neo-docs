// @ts-check
/*
 * The state of the diagrams on the page and their actions. Each diagram has an element id, the
 * keys of its open parts ("+N more" rows, open nodes) and a function that draws it. A click or
 * Enter or Space on `[data-diagram-act]` changes the state and draws the diagram again in place,
 * with the focus back on the same box. The "Diagram | Tree" switch of a relation view is here too.
 */
import { closest } from '../../core/dom.js';

/** @typedef {{ open: Set<string>, draw: () => string }} DiagramRecord */

const DIAGRAMS = /** @type {Map<string, DiagramRecord>} */ (new Map());
const VIEWS = /** @type {Map<string, 'diagram' | 'tree'>} */ (new Map());
const SWITCHES = /** @type {Map<string, () => void>} */ (new Map());

/**
 * The open keys of a diagram. A new diagram id starts with none open; the same id keeps them.
 *
 * @param {string} id
 * @returns {Set<string>}
 */
export function openKeysOf(id) {
  const record = DIAGRAMS.get(id);
  return record ? record.open : new Set();
}

/**
 * Keeps the draw function of a diagram, for a redraw after an action.
 *
 * @param {string} id
 * @param {Set<string>} open
 * @param {() => string} draw
 * @returns {void}
 */
export function keepDiagram(id, open, draw) {
  DIAGRAMS.set(id, { open, draw });
}

/**
 * Forgets the open keys of diagrams (a new entity in the same element).
 *
 * @param {string[]} ids
 * @returns {void}
 */
export function forgetDiagrams(ids) {
  ids.forEach((id) => DIAGRAMS.delete(id));
}

/**
 * The view of a relation view: the diagram on wide screens, the tree on narrow ones, until the
 * reader picks one.
 *
 * @param {string} id
 * @returns {'diagram' | 'tree'}
 */
export function viewOf(id) {
  if (VIEWS.has(id)) return VIEWS.get(id);
  return window.matchMedia('(min-width: 900px)').matches ? 'diagram' : 'tree';
}

/**
 * Keeps the function that draws a relation view again after the reader switches the view.
 *
 * @param {string} id
 * @param {() => void} redraw
 * @returns {void}
 */
export function keepViewSwitch(id, redraw) {
  SWITCHES.set(id, redraw);
}

/** Draws a diagram again and puts the focus back on the box with the same key. */
function redrawDiagram(id, focusKey) {
  const record = DIAGRAMS.get(id);
  const element = document.getElementById(id);
  if (!record || !element) return;
  element.outerHTML = record.draw();
  const target = /** @type {HTMLElement | SVGElement | null} */ (document.getElementById(id).querySelector(`[data-focus-key="${CSS.escape(focusKey)}"]`));
  const fallback = /** @type {SVGElement | null} */ (document.getElementById(id).querySelector('svg'));
  const focused = target || fallback;
  if (focused) focused.focus({ preventScroll: true });
  markScrollHints(document.getElementById(id));
}

/** Runs the action of a control. */
function runAction(control) {
  const { diagramAct, diagram, key, showAs } = control.dataset;
  if (diagramAct === 'view') {
    VIEWS.set(diagram, /** @type {'diagram' | 'tree'} */ (showAs));
    const redraw = SWITCHES.get(diagram);
    if (redraw) redraw();
    return;
  }
  const record = DIAGRAMS.get(diagram);
  if (!record) return;
  if (record.open.has(key)) record.open.delete(key); else record.open.add(key);
  redrawDiagram(diagram, control.dataset.focusKey || key);
}

/**
 * Shows a fade at each side of a diagram where more of it is out of view (a scroll hint). A new
 * diagram always starts at its left edge, so nothing is cut on the left.
 *
 * @param {ParentNode} root
 * @returns {void}
 */
export function markScrollHints(root) {
  root.querySelectorAll('.diagram-scroll').forEach((scroller) => {
    const frame = scroller.parentElement;
    frame.classList.toggle('is-more-left', scroller.scrollLeft > 1);
    frame.classList.toggle('is-more-right', scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 1);
  });
}

/**
 * Makes the diagram controls work. Call it one time: it listens on the page element.
 *
 * @param {HTMLElement} pageElement
 * @returns {void}
 */
export function bindDiagrams(pageElement) {
  new MutationObserver(() => markScrollHints(pageElement)).observe(pageElement, { childList: true, subtree: true });
  pageElement.addEventListener('scroll', (event) => {
    const scroller = closest(event.target, '.diagram-scroll');
    if (scroller) markScrollHints(scroller.parentElement);
  }, true);
  window.addEventListener('resize', () => markScrollHints(pageElement));
  pageElement.addEventListener('click', (event) => {
    const control = closest(event.target, '[data-diagram-act]');
    if (control) { event.preventDefault(); runAction(control); }
  });
  pageElement.addEventListener('keydown', (event) => {
    const control = closest(event.target, '[data-diagram-act]');
    if (!control || control.tagName === 'BUTTON' || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    runAction(control);
  });
}
