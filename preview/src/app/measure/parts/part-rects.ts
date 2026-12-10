import { seenStandIn } from './visible-box';

/**
 * Geometry for the shell: where each named part of the component is, and how tall the page is.
 * Rects are in iframe viewport pixels. The shell adds the iframe position.
 */
export interface PartRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const OVERLAY_PANES = '.cdk-overlay-container .cdk-overlay-pane';

function toRect(rect: DOMRect): PartRect {
  return { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) };
}

/** The box of an element. An element with no box of its own (inline host, display: contents) uses its children. */
export function boxOf(element: Element, depth = 0): DOMRect | null {
  const rect = element.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) return rect;
  if (depth > 3) return null;
  const boxes = [...element.children].map((child) => boxOf(child, depth + 1)).filter((box): box is DOMRect => !!box);
  if (!boxes.length) return null;
  const left = Math.min(...boxes.map((box) => box.left));
  const top = Math.min(...boxes.map((box) => box.top));
  const right = Math.max(...boxes.map((box) => box.right));
  const bottom = Math.max(...boxes.map((box) => box.bottom));
  return new DOMRect(left, top, right - left, bottom - top);
}

/** Parts that are text: an element with no text is not that part (an empty label is no label). */
const TEXT_PARTS = ['label', 'hint', 'error'];
const hasText = (element: Element): boolean => !!element.textContent?.trim();

/**
 * The box around what the component really shows: the union of its leaf elements (no element
 * children, or own text). A host that is stretched to full width then gives the box of its content.
 */
export function contentBox(host: Element): DOMRect | null {
  const leaves = [...host.querySelectorAll('*')].slice(0, 800).filter((element) => {
    const isLeaf = !element.children.length || [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
    return isLeaf && getComputedStyle(element).visibility !== 'hidden';
  });
  const boxes = leaves.map((element) => element.getBoundingClientRect()).filter((box) => box.width > 0 && box.height > 0);
  if (!boxes.length) return boxOf(host);
  const left = Math.min(...boxes.map((box) => box.left));
  const top = Math.min(...boxes.map((box) => box.top));
  const right = Math.max(...boxes.map((box) => box.right));
  const bottom = Math.max(...boxes.map((box) => box.bottom));
  return new DOMRect(left, top, right - left, bottom - top);
}

/** The first visible element in the component or its overlays that matches the selector. */
export function findPart(host: Element, selector: string, name = ''): Element | null {
  const scopes: ParentNode[] = [host, ...document.querySelectorAll(OVERLAY_PANES)];
  for (const scope of scopes) {
    let matches: Element[] = [];
    try {
      matches = [...scope.querySelectorAll(selector)];
    } catch {
      return null;
    }
    const needsText = TEXT_PARTS.includes(name);
    const shown = matches.filter((element) => boxOf(element) && (!needsText || hasText(element)));
    const visible = shown.map((element) => seenStandIn(element, host) ?? element).find((element) => boxOf(element));
    if (visible) return visible;
  }
  return null;
}

/** `root` is always the component box. Other parts use the selectors the shell sent. */
export function measureParts(host: Element, selectors: Record<string, string>): Record<string, PartRect> {
  const result: Record<string, PartRect> = {};
  const root = contentBox(host);
  if (root) result['root'] = toRect(root);
  for (const [name, selector] of Object.entries(selectors)) {
    const part = name === 'root' ? null : findPart(host, selector, name);
    const box = part && boxOf(part);
    if (box) result[name] = toRect(box);
  }
  return result;
}

/** True when the component shows something: its own box, or an open overlay pane. */
export function hasVisibleOutput(host: Element): boolean {
  return !!boxOf(host) || [...document.querySelectorAll(OVERLAY_PANES)].some((pane) => boxOf(pane));
}

/** The gap kept around an overlay pane, in pixels. */
const PANE_GAP = 8;

/**
 * The height the iframe needs: the page, plus any overlay pane that hangs below it.
 *
 * A pane in a global wrapper (snack bar, dialog) is placed against the iframe viewport, often at
 * its bottom. Its bottom edge moves down each time the iframe grows, so "bottom + gap" grew the
 * frame again and again until the height cap. Such a pane gets room below the page: page height + its own height + gaps.
 * That does not depend on the iframe height, so it does not loop, and the pane does not cover the component.
 * A connected pane (menu, select, autocomplete) hangs from its trigger, so its bottom edge counts.
 */
export function pageHeight(): number {
  const page = document.documentElement.getBoundingClientRect().height;
  const needs = [...document.querySelectorAll(OVERLAY_PANES)].map((pane) => paneNeed(pane, page));
  return Math.ceil(Math.max(page, ...needs));
}

function paneNeed(pane: Element, page: number): number {
  const rect = pane.getBoundingClientRect();
  if (pane.closest('.cdk-global-overlay-wrapper')) return page + rect.height + PANE_GAP * 2;
  return rect.bottom + PANE_GAP;
}
