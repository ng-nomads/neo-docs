// @ts-check
/*
 * Scrolling inside the page area (#main). Only #main scrolls. The window must never scroll:
 * `scrollIntoView` and `focus()` can scroll the window even when the body has `overflow: hidden`,
 * and then the header goes off the screen and a blank band shows below the page.
 */

/** The gap above a heading that a link scrolls to, in pixels. */
const TOP_GAP = 16;

/** How long the target stays pinned while sections above it load and change height, in ms. */
const PIN_TIME = 1500;

/**
 * Scrolls #main so that the element is at the top. The window does not move.
 *
 * @param {Element | null} element The element to show.
 * @returns {void}
 */
export function scrollMainTo(element) {
  const main = document.getElementById('main');
  if (!element || !main) return;
  const align = () => {
    const offset = element.getBoundingClientRect().top - main.getBoundingClientRect().top - TOP_GAP;
    if (Math.abs(offset) > 1) main.scrollTo({ top: main.scrollTop + offset, behavior: 'instant' });
  };
  align();
  pinWhileLoading(main, align);
}

/**
 * Sections above the target (the relation diagrams, the live frames) load late and change
 * height. For a short time, each frame puts the target back at the top. A wheel, touch or key
 * from the reader stops it at once.
 *
 * @param {HTMLElement} main The scroll area.
 * @param {() => void} align Puts the target at the top.
 * @returns {void}
 */
function pinWhileLoading(main, align) {
  const end = performance.now() + PIN_TIME;
  let isStopped = false;
  const stop = () => { isStopped = true; };
  for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) main.addEventListener(type, stop, { once: true, passive: true });
  const step = () => {
    if (isStopped || performance.now() > end) return;
    align();
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/**
 * Puts the window back at the top each time something scrolls it.
 *
 * @returns {void}
 */
export function keepWindowStill() {
  const reset = () => { if (window.scrollY || window.scrollX) window.scrollTo(0, 0); };
  window.addEventListener('scroll', reset, { passive: true });
  reset();
}
