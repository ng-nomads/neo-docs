// @ts-check
/*
 * neo-docs dev only. dev-client.js uses it; a build never has it.
 * The small dev status pill (rebuild state, build errors as file:line) and the dev state mark on
 * <html>. Error text comes from the build output: it goes into text nodes only.
 */

export const DEV_STATUS = { element: null, hideTimer: 0, isUpdating: false, updates: 0, state: 'connecting' };

/** `<html data-neo-dev="ready 3">`: the server state and the number of updates applied (for checks). */
export function markDevState() {
  document.documentElement.dataset.neoDev = `${DEV_STATUS.isUpdating ? 'updating' : DEV_STATUS.state} ${DEV_STATUS.updates}`;
}

const DEV_STATUS_CSS = `
.neo-dev { position: fixed; right: 16px; bottom: 16px; z-index: 1000; max-width: min(560px, calc(100vw - 32px));
  font: 13px/1.4 Roboto, system-ui, sans-serif; color: var(--ink, #191c21); }
.neo-dev[hidden] { display: none; }
.neo-dev-pill { display: inline-flex; gap: 8px; align-items: center; padding: 6px 12px; border-radius: 999px;
  background: var(--surface, #fff); box-shadow: 0 1px 2px rgba(16, 24, 40, .12), 0 0 0 1px var(--line, #e0e5ec); }
.neo-dev.is-error .neo-dev-pill { color: #b3261e; }
.neo-dev-list { margin: 8px 0 0; padding: 10px 12px; max-height: 40vh; overflow: auto; list-style: none; border-radius: 8px;
  background: var(--surface, #fff); box-shadow: 0 0 0 1px var(--line, #e0e5ec); font: 12px/1.5 'Roboto Mono', ui-monospace, monospace; }
.neo-dev-list li + li { margin-top: 6px; }
.neo-dev-file { color: #b3261e; }
.neo-dev-pill button { border: 0; background: none; padding: 2px 4px; border-radius: 6px; font: inherit; color: var(--primary, #005fb8); cursor: pointer; }
.neo-dev-pill button:hover { background: color-mix(in srgb, currentColor 8%, transparent); }
.neo-dev-pill .neo-dev-close { color: var(--ink-3, #5f6670); font-size: 16px; line-height: 1; }`;

/** At most this many error rows; the rest is one line ("and 160 more"). */
const MAX_ERROR_ROWS = 12;

function devStatusElement() {
  if (DEV_STATUS.element) return DEV_STATUS.element;
  const style = document.createElement('style');
  style.textContent = DEV_STATUS_CSS;
  document.head.append(style);
  const element = document.createElement('div');
  element.className = 'neo-dev';
  element.setAttribute('role', 'status');
  element.setAttribute('aria-live', 'polite');
  element.hidden = true;
  document.body.append(element);
  DEV_STATUS.element = element;
  return element;
}

function errorListOf(errors) {
  const list = document.createElement('ul');
  list.className = 'neo-dev-list';
  errors.slice(0, MAX_ERROR_ROWS).forEach((error) => {
    const row = document.createElement('li');
    const place = document.createElement('span');
    place.className = 'neo-dev-file';
    place.textContent = `${error.file || '(no file)'}:${error.line || 0}${error.column ? `:${error.column}` : ''}`;
    row.append(place, document.createTextNode(` ${error.message}`));
    list.append(row);
  });
  if (errors.length > MAX_ERROR_ROWS) {
    const more = document.createElement('li');
    more.textContent = `and ${errors.length - MAX_ERROR_ROWS} more. The dev server log has all of them.`;
    list.append(more);
  }
  list.hidden = true;
  return list;
}

/** "Show details" opens the error list (closed at first, so it does not cover the page). */
function detailsButtonOf(list) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Show details';
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('click', () => {
    list.hidden = !list.hidden;
    button.textContent = list.hidden ? 'Show details' : 'Hide details';
    button.setAttribute('aria-expanded', String(!list.hidden));
  });
  return button;
}

/** "×" hides the notice until the next build status. */
function closeButtonOf(element) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'neo-dev-close';
  button.textContent = '×';
  button.setAttribute('aria-label', 'Close the build message');
  button.addEventListener('click', () => { element.hidden = true; });
  return button;
}


/** Shows `text` (and the errors). `hideAfterMs` hides it again after that time. */
export function showDevStatus(text, { errors = [], hideAfterMs = 0 } = {}) {
  const element = devStatusElement();
  clearTimeout(DEV_STATUS.hideTimer);
  const pill = document.createElement('span');
  pill.className = 'neo-dev-pill';
  pill.textContent = text;
  const list = errors.length ? errorListOf(errors) : null;
  if (list) pill.append(detailsButtonOf(list), closeButtonOf(element));
  element.replaceChildren(pill, ...(list ? [list] : []));
  element.classList.toggle('is-error', errors.length > 0);
  element.hidden = false;
  if (hideAfterMs) DEV_STATUS.hideTimer = setTimeout(() => { element.hidden = true; }, hideAfterMs);
}
