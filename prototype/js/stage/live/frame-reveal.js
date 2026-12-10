// @ts-check
/*
 * A preview frame stays invisible (`data-waiting`) until its preview reports `rendered`. Then it
 * fades in. So the reader never sees a half-loaded frame: no fallback font, no icon ligature name.
 * The preview loads its fonts before its app starts (preview/src/boot/load-fonts.ts), so
 * `rendered` comes after the fonts. When a preview reports `ready` but never `rendered`, or nothing
 * at all after its page loaded, the frame shows after a short time anyway, so an error is never hidden.
 */

const FRAME_REVEAL = { afterReadyMs: 800, afterLoadMs: 3000 };

function revealFrame(frame) {
  clearTimeout(frame.revealTimer);
  frame.removeAttribute('data-waiting');
}

function onFrameRevealMessage(event) {
  const frame = [.../** @type {NodeListOf<HTMLIFrameElement>} */ (document.querySelectorAll('iframe[data-waiting]'))].find((candidate) => candidate.contentWindow === event.source);
  const type = event.data && event.data.type;
  if (!frame) return;
  if (type === 'rendered') revealFrame(frame);
  else if (type === 'ready') {
    clearTimeout(frame.revealTimer);
    frame.revealTimer = setTimeout(() => revealFrame(frame), FRAME_REVEAL.afterReadyMs);
  }
}
/** The load event of an iframe does not bubble, so the listener captures it. */
function onFrameLoad(event) {
  const frame = event.target;
  if (!(frame instanceof HTMLIFrameElement) || !frame.hasAttribute('data-waiting')) return;
  clearTimeout(frame.revealTimer);
  frame.revealTimer = setTimeout(() => revealFrame(frame), FRAME_REVEAL.afterLoadMs);
}

/**
 * Starts to show each preview frame when it is ready.
 *
 */
export function startFrameReveal() {
  window.addEventListener('message', onFrameRevealMessage);
  document.addEventListener('load', onFrameLoad, true);
}
