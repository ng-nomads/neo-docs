// @ts-check
/* The quality marker of an entry in the header menu and in the search: a small dot with a label. */

/**
 * The problems of an entry as one text: "2 lint errors, 1 failed test". Empty when it has none.
 *
 * @param {Entry} entry
 * @returns {string}
 */
export function problemText(entry) {
  const quality = entry.quality;
  if (!quality) return '';
  const errors = quality.lint ? quality.lint.errors : 0;
  const failed = quality.tests ? quality.tests.failed : 0;
  const parts = [errors && `${errors} lint error${errors === 1 ? '' : 's'}`, failed && `${failed} failed test${failed === 1 ? '' : 's'}`];
  return parts.filter(Boolean).join(', ');
}

/**
 * The marker: a small dot when the entry has lint errors or failed tests.
 *
 * @param {Entry} entry
 * @returns {string} HTML, or '' when there is no problem.
 */
export function qualityMarkHtml(entry) {
  const label = problemText(entry);
  return label ? `<span class="t-mark" role="img" aria-label="${label}" title="${label}"></span>` : '';
}
