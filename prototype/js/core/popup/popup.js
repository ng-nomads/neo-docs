// @ts-check
/*
 * One small popup at a time: a menu, a list of links or a panel that a button opens (disclosure).
 * The button gets aria-expanded. A click outside, Esc or Tab out of the popup closes it; Esc gives
 * the focus back to the button. Up, Down, Home and End move the focus over the options of the popup
 * (`[data-option]`) unless the caller handles the key first (`onKey` returns true).
 */

/**
 * @typedef {{
 *   trigger: HTMLElement,
 *   panel: HTMLElement,
 *   onKey?: (event: KeyboardEvent) => boolean,
 *   onClose?: () => void,
 * }} PopupOptions
 */

/** @type {PopupOptions | null} */
let openPopup = null;

/**
 * The options of a popup that a person can reach: visible and not disabled.
 *
 * @param {HTMLElement} panel
 * @returns {HTMLElement[]}
 */
export const optionsOf = (panel) => /** @type {HTMLElement[]} */ ([...panel.querySelectorAll('[data-option]')])
  .filter((option) => !option.hasAttribute('disabled') && option.getClientRects().length > 0);

/**
 * Moves the focus to the next or the previous option, or to the first or the last one.
 *
 * @param {HTMLElement[]} options
 * @param {string} key ArrowDown, ArrowUp, Home or End.
 * @returns {boolean} True when the key was a move key.
 */
export function moveFocus(options, key) {
  if (!options.length || !/^(ArrowDown|ArrowUp|Home|End)$/.test(key)) return false;
  const index = options.indexOf(/** @type {HTMLElement} */ (document.activeElement));
  const step = key === 'ArrowDown' ? 1 : -1;
  const next = key === 'Home' ? 0 : key === 'End' ? options.length - 1 : index < 0 ? 0 : (index + step + options.length) % options.length;
  options[next].focus();
  return true;
}

/**
 * Tells if a popup is open, or if this trigger opened the open popup.
 *
 * @param {HTMLElement} [trigger]
 * @returns {boolean}
 */
export const isPopupOpen = (trigger) => !!openPopup && (!trigger || openPopup.trigger === trigger);

/**
 * Closes the open popup.
 *
 * @param {boolean} [shouldFocusTrigger] True to give the focus back to the button.
 * @returns {void}
 */
export function closePopup(shouldFocusTrigger = false) {
  if (!openPopup) return;
  const { trigger, panel, onClose } = openPopup;
  openPopup = null;
  panel.hidden = true;
  trigger.setAttribute('aria-expanded', 'false');
  if (onClose) onClose();
  if (shouldFocusTrigger) trigger.focus();
}

/**
 * Opens a popup and closes the one that was open.
 *
 * @param {PopupOptions} options
 * @param {'first' | 'current' | 'none'} [focus] Where the focus goes: the first option, the current option (`[aria-current]`, `[aria-checked=true]`) or nowhere.
 * @returns {void}
 */
export function showPopup(options, focus = 'first') {
  closePopup();
  openPopup = options;
  options.panel.hidden = false;
  options.trigger.setAttribute('aria-expanded', 'true');
  const all = optionsOf(options.panel);
  const current = all.find((option) => option.matches('[aria-current], [aria-checked="true"], [aria-selected="true"]'));
  const target = focus === 'current' ? current || all[0] : focus === 'first' ? all[0] : null;
  if (target) target.focus();
}

/**
 * Opens the popup when it is closed, and closes it when this button opened it.
 *
 * @param {PopupOptions} options
 * @param {'first' | 'current' | 'none'} [focus]
 * @returns {void}
 */
export function togglePopup(options, focus = 'first') {
  if (isPopupOpen(options.trigger)) closePopup(); else showPopup(options, focus);
}

function onPointerDown(event) {
  if (!openPopup) return;
  const target = /** @type {Node} */ (event.target);
  if (openPopup.panel.contains(target) || openPopup.trigger.contains(target)) return;
  closePopup();
}

function onKeyDown(event) {
  if (!openPopup || !openPopup.panel.contains(/** @type {Node} */ (event.target))) {
    if (openPopup && event.key === 'Escape' && openPopup.trigger === event.target) { event.preventDefault(); closePopup(); }
    return;
  }
  if (openPopup.onKey && openPopup.onKey(event)) return;
  if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closePopup(true); return; }
  if (moveFocus(optionsOf(openPopup.panel), event.key)) event.preventDefault();
}

function onFocusIn(event) {
  if (!openPopup) return;
  const target = /** @type {Node} */ (event.target);
  if (!openPopup.panel.contains(target) && !openPopup.trigger.contains(target)) closePopup();
}

/**
 * Adds the document listeners of the popups. Call it once at start.
 *
 * @returns {void}
 */
export function startPopups() {
  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('focusin', onFocusIn);
}
