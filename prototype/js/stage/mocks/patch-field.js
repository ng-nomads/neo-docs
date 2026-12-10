// @ts-check
/* Keeps focus while the text input mock re-draws: the live input element is never replaced. */
/** Copies the new mock around the live input without moving the input itself. */
import { $ } from '../../core/dom.js';

/**
 * Changes the field in the page to match the new HTML. Keeps the live input, so focus stays.
 *
 * @param {HTMLElement} host The mock element.
 * @param {string} html The new HTML of the mock.
 * @param {HTMLElement} live The live input that must stay.
 */
export function patchField(host, html, live) {
  const scratch = document.createElement('div');
  scratch.innerHTML = html;
  const field = live.closest('.m3-field'), next = $('.m3-field', scratch);
  if (!next) { host.innerHTML = html; return; }
  const box = live.closest('.box'), nextBox = $('.box', next);
  field.className = next.className;
  [...field.children].forEach((c) => c !== box && c.remove());
  let before = true;
  [...next.children].forEach((c) => { if (c.classList.contains('box')) before = false; else before ? box.before(c) : field.append(c); });
  [...box.children].forEach((c) => c !== live && c.remove());
  [...nextBox.children].forEach((c) => c.tagName !== 'INPUT' && box.prepend(c));
  const ni = $('input', nextBox);
  ['placeholder', 'aria-invalid'].forEach((a) => live.setAttribute(a, ni.getAttribute(a) || ''));
  ni.hasAttribute('maxlength') ? live.setAttribute('maxlength', ni.getAttribute('maxlength')) : live.removeAttribute('maxlength');
  $('.m3-sub', host).replaceWith($('.m3-sub', scratch));
  const help = $('.help', host), nextHelp = $('.help', scratch);
  if (help && nextHelp) help.replaceWith(nextHelp); else if (help) help.remove(); else if (nextHelp) $('.m3-tf', host).prepend(nextHelp);
}

