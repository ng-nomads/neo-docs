// @ts-check
/*
 * The details under the Quality line: lint problems (file:line, message, rule), failed and
 * skipped tests (name, file:line, message), and coverage per own file. They come from
 * data/quality/<entry id>.json, loaded when the reader opens the details, never before.
 * The text comes from the library and its tools: it goes into the page escaped.
 */
import { esc } from '../core/dom.js';
import { LIB } from '../core/library-state.js';

/** Loaded details by "id version", so a new run (new version) loads them again. */
const DETAILS = new Map();

/**
 * Loads the details of one entry.
 *
 * @param {string} id
 * @returns {Promise<QualityDetails>}
 */
export async function loadQualityDetails(id) {
  const version = LIB.quality ? LIB.quality.version : '';
  const key = `${id} ${version}`;
  if (!DETAILS.has(key)) {
    const response = await fetch(`data/quality/${encodeURIComponent(id)}.json?v=${encodeURIComponent(version)}`);
    if (!response.ok) throw new Error(`The quality details did not load (${response.status}).`);
    DETAILS.set(key, await response.json());
  }
  return DETAILS.get(key);
}

const fileName = (file) => file.split('/').pop();
const placeOf = (file, line) => `${fileName(file || '(no file)')}${line ? `:${line}` : ''}`;

function lintHtml(problems) {
  if (!problems) return '';
  const rows = problems.map((problem) => `<li class="q-row${problem.severity === 'error' ? ' is-error' : ''}">
    <span class="q-place" title="${esc(problem.file)}">${esc(placeOf(problem.file, problem.line))}</span>
    <span class="q-text">${esc(problem.message)}</span>
    <span class="q-rule">${esc(problem.rule)}</span></li>`).join('');
  return `<h3 class="q-head">Lint problems</h3>${rows ? `<ul class="q-list">${rows}</ul>` : '<p class="q-none">No lint problems.</p>'}`;
}

function testsHtml(tests) {
  if (!tests) return '';
  const shown = tests.filter((test) => test.status !== 'passed');
  const rows = shown.map((test) => {
    const failure = test.failure || { message: '', file: test.spec, line: 0 };
    const place = test.status === 'failed' ? `<span class="q-place" title="${esc(failure.file || '')}">${esc(placeOf(failure.file, failure.line))}</span>` : '<span class="q-place">Skipped</span>';
    const message = test.status === 'failed' ? `<span class="q-message">${esc(failure.message)}</span>` : '';
    return `<li class="q-row${test.status === 'failed' ? ' is-error' : ''}">${place}<span class="q-text">${esc(test.name)}${message}</span></li>`;
  }).join('');
  const passed = tests.length - shown.length;
  const note = tests.length
    ? `<p class="q-none">${passed} of ${tests.length} tests passed${shown.length ? '.' : '. No failed or skipped tests.'}</p>`
    : '<p class="q-none">No spec file for this component.</p>';
  return `<h3 class="q-head">Tests</h3>${note}${rows ? `<ul class="q-list">${rows}</ul>` : ''}`;
}

const percentText = (value) => (value === null || value === undefined ? '–' : `${Math.floor(value)} %`);

function coverageHtml(files) {
  if (!files) return '';
  const rows = files.map((file) => `<tr><th scope="row" title="${esc(file.file)}">${esc(fileName(file.file))}</th>
    <td>${percentText(file.lines)}</td><td>${percentText(file.branches)}</td><td>${percentText(file.functions)}</td></tr>`).join('');
  return `<h3 class="q-head">Coverage by file</h3><table class="q-table"><thead><tr><th scope="col">File</th><th scope="col">Lines</th><th scope="col">Branches</th><th scope="col">Functions</th></tr></thead><tbody>${rows}</tbody></table>`;
}

/**
 * Draws the details of one entry.
 *
 * @param {QualityDetails} details
 * @returns {string} HTML.
 */
export function detailsHtml(details) {
  return `${lintHtml(details.lint)}${testsHtml(details.tests)}${coverageHtml(details.coverage)}`;
}
