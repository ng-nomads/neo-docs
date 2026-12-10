// @ts-check
/*
 * The "Background" control in the stage foot: the opacity of the canvas behind the component,
 * from 0 % (see-through, the stage paper shows) to 100 % (solid, the default).
 * The start value is the config value (preview.canvas.opacity, in window.NEO_PREVIEW). A change
 * here is kept in localStorage and goes to every preview frame on the page: live stages, the
 * variant grid and the example frames. New frames get it as ?canvas=<0..1> in their address.
 * Material state layers (hover, focus, pressed) are see-through, so below 100 % they mix with
 * the paper behind the frame. The control title says so.
 */
import { $, $$ } from '../../core/dom.js';

const CANVAS_KEY = 'neo-canvas-opacity';
const CANVAS_DEFAULT = Number((window.NEO_PREVIEW || {}).canvas?.opacity ?? 1);
const CANVAS = { opacity: readCanvasOpacity() };

function clampOpacity(value) {
  const opacity = Number(value);
  return Number.isFinite(opacity) ? Math.min(1, Math.max(0, opacity)) : CANVAS_DEFAULT;
}

function readCanvasOpacity() {
  try {
    const saved = localStorage.getItem(CANVAS_KEY);
    return saved === null ? CANVAS_DEFAULT : clampOpacity(saved);
  } catch { return CANVAS_DEFAULT; }
}

function saveCanvasOpacity(opacity) {
  try { localStorage.setItem(CANVAS_KEY, String(opacity)); } catch { /* Storage can be blocked; the control still works. */ }
}

/**
 * The query part for a new preview frame, for example "&canvas=0.5".
 *
 * @returns {string} The query part.
 */
export const canvasQuery = () => `&canvas=${CANVAS.opacity}`;

const percentOf = (opacity) => Math.round(opacity * 100);

/**
 * Makes the HTML of the Background opacity control.
 *
 * @returns {string} The HTML.
 */
export function canvasControlHtml() {
  const percent = percentOf(CANVAS.opacity);
  return `<label class="foot-range" title="Background behind the component. Below 100 %, hover and press colours mix with the paper.">
    Background<input type="range" min="0" max="100" step="5" value="${percent}" data-act="canvas" aria-label="Background opacity">
    <output data-canvas-value>${percent} %</output></label>`;
}

/** Every preview frame on the page: live stages, variant grids and examples. */
function previewFrames() {
  return $$('iframe[data-live-frame], iframe[data-ex-frame]');
}

/** Sets the value on every control and every frame. */
function setCanvasOpacity(opacity) {
  CANVAS.opacity = clampOpacity(opacity);
  saveCanvasOpacity(CANVAS.opacity);
  const percent = percentOf(CANVAS.opacity);
  $$('[data-act="canvas"]').forEach((input) => { input.value = String(percent); });
  $$('[data-canvas-value]').forEach((output) => { output.textContent = `${percent} %`; });
  previewFrames().forEach((frame) => frame.contentWindow?.postMessage({ type: 'canvas', opacity: CANVAS.opacity }, '*'));
}

/**
 * Connects the Background opacity control of the stage.
 *
 * @param {HTMLElement} stage The .stage element.
 */
export function bindCanvasControl(stage) {
  const input = $('[data-act="canvas"]', stage);
  if (input) input.addEventListener('input', () => setCanvasOpacity(Number(input.value) / 100));
}
