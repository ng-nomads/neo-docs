// @ts-check
/*
 * The Quality line under the page header: "Lint 0 errors · 2 warnings · Tests 14 passed ·
 * Coverage 87 % lines". It opens the details (quality-details.js). Only errors and failed tests
 * have colour. Nothing shows when the library data has no quality (quality off).
 * In dev, the dev client calls showQualityStatus ("Running 3 specs…") and refreshQuality (new
 * results); the page is not drawn again.
 */
import { $, esc } from '../core/dom.js';
import { BY_ID, LIB, state } from '../core/library-state.js';
import { refreshNavigation } from '../navigation/menu/nav-menu.js';
import { detailsHtml, loadQualityDetails } from './quality-details.js';

const QUALITY = { status: '', isOpen: false };

const countText = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
const errorText = (text, isError) => (isError ? `<span class="q-error">${text}</span>` : text);

/**
 * The parts of the line, as HTML.
 *
 * @param {QualitySummary} quality
 * @returns {string[]}
 */
function partsOf(quality) {
  const parts = [];
  if (quality.lint) {
    const { errors, warnings } = quality.lint;
    parts.push(`<span class="q-label">Lint</span> ${errorText(countText(errors, 'error'), errors > 0)} · ${countText(warnings, 'warning')}`);
  }
  if (quality.tests) {
    const { passed, failed, skipped } = quality.tests;
    const counts = [`${passed} passed`, failed ? errorText(`${failed} failed`, true) : '', skipped ? `${skipped} skipped` : ''].filter(Boolean);
    const text = passed + failed + skipped ? counts.join(', ') : 'none';
    parts.push(`<span class="q-label">Tests</span> ${text}`);
  }
  if (quality.coverage && quality.coverage.lines !== null) parts.push(`<span class="q-label">Coverage</span> ${Math.floor(quality.coverage.lines)} % lines`);
  return parts;
}

/**
 * Draws the Quality line of an entry. Empty when quality is off.
 *
 * @param {Entry} entry
 * @returns {string} HTML.
 */
export function qualityHtml(entry) {
  if (!LIB.quality) return '';
  const quality = /** @type {QualitySummary | undefined} */ (entry.quality);
  const parts = quality ? partsOf(quality) : [];
  const status = QUALITY.status ? `<span class="q-status" role="status">${esc(QUALITY.status)}</span>` : '<span class="q-status" role="status"></span>';
  if (!parts.length) return `<section class="quality" aria-label="Quality"><p class="quality-line is-empty"><span class="q-label">Quality</span> No results for this component yet.${status}</p></section>`;
  const icon = `<span class="ms" aria-hidden="true">${QUALITY.isOpen ? 'expand_less' : 'expand_more'}</span>`;
  return `<section class="quality" aria-label="Quality" data-quality-version="${esc(LIB.quality.version || '')}">
    <button class="quality-line" type="button" data-act="quality" aria-expanded="${QUALITY.isOpen}" aria-controls="qualityDetails">${parts.join('<span class="q-dot" aria-hidden="true">·</span>')}${icon}</button>${status}
    <div class="quality-details" id="qualityDetails" ${QUALITY.isOpen ? '' : 'hidden'}></div></section>`;
}

/**
 * Fills the details panel when it is open (after a page render or new results).
 *
 * @returns {Promise<void>}
 */
export async function fillQualityDetails() {
  const panel = $('#qualityDetails');
  if (!panel || panel.hidden) return;
  panel.innerHTML = '<p class="q-none">Loading…</p>';
  try {
    panel.innerHTML = detailsHtml(await loadQualityDetails(state.id));
  } catch (error) {
    panel.innerHTML = `<p class="q-none">${esc(error.message)}</p>`;
  }
}

/**
 * Draws the Quality line of the open page again, and the menu markers (new results in dev).
 *
 * @returns {void}
 */
export function refreshQuality() {
  refreshNavigation();
  const section = $('#page .quality');
  const entry = BY_ID.get(state.id);
  if (!entry || state.view === 'present' || state.view === 'pattern') return;
  const html = qualityHtml(entry);
  if (section) section.outerHTML = html || '';
  else if (html) $('#page .page-head')?.insertAdjacentHTML('afterend', html);
  fillQualityDetails();
}

/**
 * Shows the progress of a dev quality run in the line ("Linting 1 file…"); null clears it.
 *
 * @param {string | null} text
 * @returns {void}
 */
export function showQualityStatus(text) {
  QUALITY.status = text || '';
  const status = $('#page .q-status');
  if (status) status.textContent = QUALITY.status;
}

/**
 * Makes the Quality line open and close its details.
 *
 * @returns {void}
 */
export function startQuality() {
  $('#page').addEventListener('click', (event) => {
    const line = /** @type {HTMLElement} */ (event.target).closest('[data-act="quality"]');
    if (!line) return;
    QUALITY.isOpen = line.getAttribute('aria-expanded') !== 'true';
    line.setAttribute('aria-expanded', String(QUALITY.isOpen));
    line.querySelector('.ms').textContent = QUALITY.isOpen ? 'expand_less' : 'expand_more';
    $('#qualityDetails').hidden = !QUALITY.isOpen;
    fillQualityDetails();
  });
}
