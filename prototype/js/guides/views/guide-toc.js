// @ts-check
/*
 * "On this page" follows the reading: the heading at the top of the page area (#main) is marked in
 * the right column and in the left rail (aria-current="location"). One scroll listener on #main for
 * the whole shell, bound one time; it does nothing on other pages. A heading link opens the guide
 * at the heading with scrollMainTo (the window never scrolls).
 */
import { $, $$ } from '../../core/dom.js';

/** A heading counts as "in view" when its top is this far under the top of #main, or higher. */
const READ_LINE = 96;

const TOC = { isBound: false, frame: 0 };

/** The id of the last heading whose top is above the read line, or the first heading. */
function currentHeadingId(main, body) {
  const top = main.getBoundingClientRect().top + READ_LINE;
  const headings = $$('h2[id], h3[id]', body);
  let current = headings[0];
  for (const heading of headings) {
    if (heading.getBoundingClientRect().top > top) break;
    current = heading;
  }
  return current ? current.id : '';
}

/** Marks the links of the heading in view. */
function markCurrent() {
  TOC.frame = 0;
  const body = $('#guideBody');
  const main = $('#main');
  if (!body || !main) return;
  const id = currentHeadingId(main, body);
  $$('[data-heading]').forEach((link) => {
    if (link.dataset.heading === id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}

/**
 * Marks the heading in view now and on every scroll of #main.
 *
 * @returns {void}
 */
export function followHeadings() {
  if (!TOC.isBound) {
    TOC.isBound = true;
    $('#main').addEventListener('scroll', () => {
      if (!TOC.frame && $('#guideBody')) TOC.frame = requestAnimationFrame(markCurrent);
    }, { passive: true });
  }
  markCurrent();
}
