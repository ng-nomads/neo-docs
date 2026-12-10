// @ts-check
/* Small DOM readers and the HTML escape used by every view. */

/**
 * Escapes the characters of a text that HTML reads as markup.
 *
 * @param {unknown} text
 * @returns {string}
 */
export const esc = (text) => String(text ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
/**
 * The first element that matches, or null. Typed `any`, so a caller can read `.value` or `.dataset`
 * with no cast: the shell knows which element a selector finds.
 * @param {string} selector
 * @param {ParentNode} [root]
 * @returns {any}
 */
export const $ = (selector, root = document) => root.querySelector(selector);
/**
 * Every element that matches, as an array.
 * @param {string} selector
 * @param {ParentNode} [root]
 * @returns {any[]}
 */
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/**
 * Tells if an element is a field where the user types.
 *
 * @param {{ tagName: string, isContentEditable?: boolean } | null | undefined} element
 * @returns {boolean}
 */
export const isTyping = (element) => element && (/^(INPUT|TEXTAREA|SELECT)$/.test(element.tagName) || element.isContentEditable);
export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * The nearest element that matches: the target itself or a parent. Typed `any`, like `$`.
 * @param {EventTarget | null} target
 * @param {string} selector
 * @returns {any}
 */
export const closest = (target, selector) => (target instanceof Element ? target.closest(selector) : null);
