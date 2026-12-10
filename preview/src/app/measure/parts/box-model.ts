import { boxOf } from './part-rects';

/** Sides in CSS order: top, right, bottom, left. */
export type Sides = [number, number, number, number];

/**
 * The box model of one element, like the DevTools overlay: the border box (iframe viewport px),
 * and the margin, border and padding widths. `label` is `tag.class · W×H`.
 */
export interface BoxModelRect {
  x: number;
  y: number;
  width: number;
  height: number;
  margin: Sides;
  border: Sides;
  padding: Sides;
  label: string;
}

const SIDES = ['top', 'right', 'bottom', 'left'];
const round = (value: number) => Math.round(value * 10) / 10;

function sides(style: CSSStyleDeclaration, prefix: string, suffix = ''): Sides {
  return SIDES.map((side) => round(parseFloat(style.getPropertyValue(`${prefix}-${side}${suffix}`)) || 0)) as Sides;
}

/** `tag.first-class.second-class`, without the preview's own classes. */
export function describeElement(element: Element): string {
  const classes = [...element.classList].filter((name) => !name.startsWith('neo-') && !name.startsWith('ng-')).slice(0, 2);
  return [element.tagName.toLowerCase(), ...classes].join('.');
}

/** Reads the box model of an element from its computed style and its box. */
export function measureBoxModel(element: Element): BoxModelRect | null {
  const box = boxOf(element);
  if (!box) return null;
  const style = getComputedStyle(element);
  const isContents = style.display === 'contents' || style.display === 'inline';
  const zero: Sides = [0, 0, 0, 0];
  return {
    x: round(box.x),
    y: round(box.y),
    width: round(box.width),
    height: round(box.height),
    margin: isContents ? zero : sides(style, 'margin'),
    border: isContents ? zero : sides(style, 'border', '-width'),
    padding: isContents ? zero : sides(style, 'padding'),
    label: `${describeElement(element)} · ${Math.round(box.width)}×${Math.round(box.height)}`,
  };
}

const hasOwnSpace = (element: Element): boolean => {
  const style = getComputedStyle(element);
  const total = [...sides(style, 'padding'), ...sides(style, 'border', '-width')].reduce((sum, value) => sum + value, 0);
  return total > 0;
};

/** Element children that have a box and take part in the layout (no absolute overlays). */
export function layoutChildren(element: Element): Element[] {
  return [...element.children].filter((child) => {
    const box = boxOf(child);
    if (!box || box.width * box.height < 4) return false;
    const position = getComputedStyle(child).position;
    return position !== 'absolute' && position !== 'fixed';
  });
}

/**
 * The element that frames the component, for the backdrop: the sidecar selector, else the first
 * element below the host with its own padding or border, or with two or more children.
 */
export function frameElement(host: Element, selector?: string): Element | null {
  if (selector) {
    try {
      const found = host.matches(selector) ? host : host.querySelector(selector);
      if (found && boxOf(found)) return found;
    } catch {
      /* A bad sidecar selector falls back to the generic search. */
    }
  }
  let node: Element = host;
  for (let depth = 0; depth < 8; depth++) {
    const style = getComputedStyle(node);
    if (style.display !== 'contents' && hasOwnSpace(node)) return node;
    const children = layoutChildren(node);
    if (children.length !== 1) return boxOf(node) ? node : children[0] ?? null;
    node = children[0];
  }
  return node;
}
