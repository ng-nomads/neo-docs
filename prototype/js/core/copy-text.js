// @ts-check
/* Copy to the clipboard, with a toast that tells the truth when the copy fails. */
import { $ } from './dom.js';

let toastTimer;
function toast(text) {
  const element = $('#toast');
  element.textContent = text;
  element.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('show'), 1800);
}

/** The old copy command, for pages where the Clipboard API is blocked (http, file). */
function copyWithCommand(text) {
  const area = document.createElement('textarea');
  area.value = text;
  document.body.append(area);
  area.select();
  let isCopied = false;
  try { isCopied = document.execCommand('copy'); } catch { isCopied = false; }
  area.remove();
  return isCopied;
}

function showCopied(button) {
  const label = button.querySelector('.lbl');
  const oldText = label ? label.textContent : '';
  button.classList.add('is-done');
  if (label) label.textContent = 'Copied';
  setTimeout(() => {
    button.classList.remove('is-done');
    if (label) label.textContent = oldText;
  }, 1600);
}

/**
 * Copies `text`. The caller gives the success message, for example "Config copied".
 *
 * @param {string} text
 * @param {HTMLElement | null | undefined} [button]
 * @param {string} [successText]
 * @returns {Promise<void>}
 */
export async function copyText(text, button, successText = 'Code copied') {
  let isCopied = false;
  try {
    await navigator.clipboard.writeText(text);
    isCopied = true;
  } catch {
    isCopied = copyWithCommand(text);
  }
  if (!isCopied) {
    toast('Copy failed. Select the code and press Ctrl+C.');
    return;
  }
  if (button) showCopied(button);
  toast(successText);
}
