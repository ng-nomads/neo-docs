/**
 * The canvas behind the component: its colour and its opacity (0 = see-through, 1 = solid).
 * The default comes from the config (`preview.canvas`, written into the page head as CSS variables),
 * `?canvas=<0..1>` sets it when the frame starts, and the shell changes it live with a
 * `{ type: 'canvas', opacity }` message. Note: Material state layers (hover, focus, pressed) are
 * see-through, so on a see-through canvas they mix with the shell paper behind the frame.
 */
const OPACITY_VARIABLE = '--neo-preview-canvas-opacity';

/** A number from 0 to 1, or null when the value is not a number. */
export function readOpacity(value: unknown): number | null {
  const opacity = Number(value);
  if (value === null || value === '' || !Number.isFinite(opacity)) return null;
  return Math.min(1, Math.max(0, opacity));
}

function setOpacity(opacity: number): void {
  document.documentElement.style.setProperty(OPACITY_VARIABLE, String(opacity));
}

/** Applies `?canvas=` and listens for live changes from the parent window only. */
export function startCanvas(): void {
  const start = readOpacity(new URLSearchParams(location.search).get('canvas'));
  if (start !== null) setOpacity(start);
  window.addEventListener('message', (event: MessageEvent) => {
    if (event.source !== window.parent || window.parent === window) return;
    const message = event.data as { type?: string; opacity?: unknown } | undefined;
    if (!message || message.type !== 'canvas') return;
    const opacity = readOpacity(message.opacity);
    if (opacity !== null) setOpacity(opacity);
  });
}
