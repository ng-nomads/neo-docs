// @ts-check
/* The code viewer: HTML and TypeScript for the current state, with Copy (PLAN section 7.6). */
import { htmlFor, isTypescriptCopyable, typescriptFor } from '../code-generator/print-usage.js';
import { tint } from './code-tint.js';
import { $$ } from '../core/dom.js';
import { state } from '../core/library-state.js';

/**
 * Gives the code of the open tab, as plain text.
 *
 * @param {Entry} entry
 * @returns {string}
 */
export const currentCode = (entry) => (state.codeTab === 'ts' ? typescriptFor(entry) : htmlFor(entry));

/**
 * The TypeScript tab has no Copy when a class it needs is not exported (C5).
 *
 * @param {Entry} entry
 * @returns {boolean}
 */
export const canCopyCode = (entry) => state.codeTab !== 'ts' || isTypescriptCopyable(entry);

/**
 * Draws the code viewer: the tabs, the Copy button and the code.
 *
 * @param {Entry} entry
 * @param {boolean} [isCompact] True in the side panel.
 * @returns {string} HTML.
 */
export function codeViewHtml(entry, isCompact) {
  const tab = (key, label) => `<button role="tab" aria-selected="${state.codeTab === key}" data-code-tab="${key}">${label}</button>`;
  const code = state.codeTab === 'ts' ? tint(typescriptFor(entry), 'ts') : tint(htmlFor(entry), 'html');
  const copy = canCopyCode(entry)
    ? '<button class="btn" data-act="copy-code" title="Copy code (Shift C)"><span class="ms" aria-hidden="true">content_copy</span><span class="lbl">Copy</span><kbd aria-hidden="true">⇧ C</kbd></button>'
    : '<span class="code-hint"><span class="ms" aria-hidden="true">lock</span>Not exported. Apps cannot import it.</span>';
  return `<div class="codeview">
    <div class="code-bar"><div class="tabs" role="tablist" aria-label="Code language">${tab('html', 'HTML')}${tab('ts', 'TypeScript')}</div><span class="grow"></span>
      ${isCompact ? '' : '<span class="code-hint">Updates as you change the notes</span>'}
      ${copy}</div>
    <pre tabindex="0" aria-label="Code for the current state"><code>${code}</code></pre></div>`;
}

/**
 * Draws the Code section of the page.
 *
 * @param {Entry} entry
 * @returns {string} HTML.
 */
export function codeSectionHtml(entry) {
  return `<section class="section" aria-labelledby="code-h">
    <div class="section-head"><button class="collapse-btn" aria-expanded="${state.codeOpen}" aria-controls="code-body" data-act="toggle-code">
      <span class="ms" aria-hidden="true">expand_more</span><h2 id="code-h">Code</h2></button>
      <span class="sub">Copy the usage for the state above.</span></div>
    <div class="card code-card" id="code-body" ${state.codeOpen ? '' : 'hidden'}>${codeViewHtml(entry)}</div></section>`;
}

/**
 * Draws every code viewer again, for example after a value changes.
 *
 * @param {Entry} entry
 * @returns {void}
 */
export function refreshCode(entry) {
  $$('.codeview').forEach((view) => { view.outerHTML = codeViewHtml(entry, !!view.closest('.side')); });
}
