// @ts-check
/* Clicks, typing and keyboard shortcuts on the component page. */

/** After a control changes: sync the twin controls (notes and Inputs tab) and the live code. */
import { canCopyCode, currentCode, refreshCode } from '../code-viewer/code-section.js';
import { copyText } from '../core/copy-text.js';
import { $, $$, isTyping } from '../core/dom.js';
import { scrollMainTo } from '../core/main-scroll.js';
import { BY_ID, state, valuesOf } from '../core/library-state.js';
import { onExampleClick } from '../examples/example-code.js';
import { apiSectionHtml, apiTableHtml } from '../page/api-section.js';
import { decorateMarkdown, docsSectionHtml } from '../page/docs-section.js';
import { highlightSource, refreshSidePanel, sampleFor, slotStatusHtml } from '../playground/playground.js';
import { enterPresent } from '../present/present-mode.js';
import { go } from './app.js';
import { isOtherView } from './page-routes.js';
import { openSearch } from '../search/search.js';
import { SAMPLE_INPUT } from '../stage/sample-picker.js';
import { emit, refreshMock } from '../stage/stage.js';

/**
 * Updates the controls, the code and the stage after a value changes.
 *
 * @param {Entry} entry
 * @param {Element | null} [source] The element that changed. Its controls stay as they are.
 * @returns {void}
 */
export function onValues(entry, source) {
  const values = valuesOf(entry);
  $$('[data-input]').forEach((control) => {
    if (source && source.contains(control)) return;
    if (control.dataset.input === SAMPLE_INPUT) return;
    const note = control.closest('.note');
    if (note && note.contains(document.activeElement) && !source) return;
    const value = values[control.dataset.input];
    if (control.classList.contains('switch')) control.setAttribute('aria-checked', !!value);
    else if (control.matches('[role=radio]')) { const isPicked = control.dataset.value === String(value); control.setAttribute('aria-checked', isPicked); control.tabIndex = isPicked ? 0 : -1; }
    else if (control.classList.contains('sel')) $('.sel-btn span', control).textContent = value || 'Not set';
    else if (control.dataset.kind === 'json' && document.activeElement !== control) control.value = JSON.stringify(value, null, 1);
    else if (control.tagName === 'INPUT' && document.activeElement !== control) control.value = value;
  });
  refreshCode(entry);
}

function setView(view) { if (view !== state.view) go(state.id, view); }

/** Clicks on tabs and buttons that only change the page state. Returns true when handled. */
function onStateClick(entry, target, dataset) {
  if (dataset.codeTab) { state.codeTab = dataset.codeTab; refreshCode(entry); $(`[data-code-tab="${dataset.codeTab}"]`)?.focus(); return true; }
  if (dataset.apiTab) { state.apiTab = dataset.apiTab; state.apiFilter = ''; $('#api').outerHTML = apiSectionHtml(entry); $(`[data-api-tab="${dataset.apiTab}"]`).focus(); return true; }
  if (dataset.doc) { state.docIndex = Number(dataset.doc); $('#docs').outerHTML = docsSectionHtml(entry); decorateMarkdown($('#mdBody')); $(`[data-doc="${dataset.doc}"]`).focus({ preventScroll: true }); return true; }
  if (dataset.sideTab) { state.sideTab = dataset.sideTab; refreshSidePanel(entry); $(`[data-side-tab="${dataset.sideTab}"]`).focus(); return true; }
  if (dataset.act === 'toggle-code') { state.codeOpen = !state.codeOpen; target.setAttribute('aria-expanded', state.codeOpen); $('#code-body').hidden = !state.codeOpen; return true; }
  return false;
}

/**
 * Handles every click on the page.
 *
 * @param {MouseEvent & { target: any }} event
 * @returns {void}
 */
export function onPageClick(event) {
  const entry = BY_ID.get(state.id);
  const target = event.target.closest('button, a');
  if (!target) return;
  if (target.dataset.exAnchor) state.pendingAnchor = target.dataset.exAnchor;
  if (onExampleClick(target)) return;
  if (state.view === 'pattern') return;
  const dataset = target.dataset;
  if (dataset.view) { setView(dataset.view); return; }
  if (dataset.act === 'present') { enterPresent(); return; }
  if (onStateClick(entry, target, dataset)) return;
  if (dataset.anchor) { event.preventDefault(); scrollMainTo(document.getElementById(dataset.anchor)); return; }
  if (dataset.fire) { const output = entry.outputs.find((candidate) => candidate.name === dataset.fire); emit(entry, output.name, sampleFor(output)); return; }
  if (dataset.act === 'copy-code') { copyText(currentCode(entry), target); return; }
  if (dataset.act === 'copy-md') { copyText($('pre', target.parentNode).textContent, target); return; }
  if (dataset.act === 'clear-events') { state.events = state.events.filter((logged) => logged.id !== state.id); refreshSidePanel(entry); $('[data-act="clear-events"]').focus(); return; }
  if (dataset.act === 'all-inputs') {
    state.sideTab = 'inputs';
    if (state.view === 'playground') refreshSidePanel(entry);
    else go(state.id, 'playground');
  }
}

/**
 * Handles the typing in the API filter and in the content editor.
 *
 * @param {Event & { target: any }} event
 * @returns {void}
 */
export function onPageInput(event) {
  if (state.view === 'pattern') return;
  const entry = BY_ID.get(state.id);
  if (event.target.id === 'apiFilter') { state.apiFilter = event.target.value; $('#apiTable').innerHTML = apiTableHtml(entry); }
  if (event.target.id !== 'edArea') return;
  state.content[entry.id] = event.target.value;
  $('#edTint').innerHTML = highlightSource(event.target.value);
  $('#slotStatus').innerHTML = slotStatusHtml(entry);
  refreshMock($('.stage'), entry);
  refreshCode(entry);
}

/**
 * Handles the keys of the page, for example O for Overview.
 *
 * @param {KeyboardEvent & { target: any }} event
 * @returns {void}
 */
export function onKey(event) {
  if (state.view === 'present') return;
  if (event.target.closest && event.target.closest('#navPanel, #guidePanel, dialog, .crumb-menu, #themePanel')) return;
  const isOtherPage = isOtherView(state.view);
  if (isOtherPage && event.key !== '/') return;
  const tab = event.target.closest && event.target.closest('.seg [role=tab]');
  if (tab && /Arrow(Left|Right)/.test(event.key)) { event.preventDefault(); setView(state.view === 'overview' ? 'playground' : 'overview'); return; }
  if (event.target.id === 'edArea' && event.key === 'Tab' && !event.shiftKey) { event.preventDefault(); document.execCommand('insertText', false, '  '); return; }
  if (isTyping(document.activeElement) || event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key;
  if (key === 'o') setView('overview');
  else if (key === 'g') setView('playground');
  else if (key === 'p') enterPresent();
  else if (key === 'C' && event.shiftKey && canCopyCode(BY_ID.get(state.id))) copyText(currentCode(BY_ID.get(state.id)), $('[data-act="copy-code"]'));
  else if (key === '/') { event.preventDefault(); openSearch(); }
}
