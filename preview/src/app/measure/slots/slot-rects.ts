import { layoutChildren } from '../parts/box-model';
import { boxOf, findPart } from '../parts/part-rects';
import { bandRect, inferSlotAxis, Rect, reservedRect, roundRect, SlotAxis, unionRect } from './slot-axis';
import { slotWords } from './slot-names';

/** A layout slot from the sidecar (`anatomy.slots`): name, the part selector, and how it reserves space. */
export interface SlotSpec {
  name: string;
  part: string;
  caption?: string;
  /** The size a reserved slot takes (px, or width and height). Default: the last measured size, else 24. */
  size?: number | { width: number; height: number };
}

/** shown: the slot shows content. kept: its element keeps a box but shows nothing. reserved: absent, but its reserve input is on. */
export type SlotState = 'shown' | 'kept' | 'reserved';

export interface SlotRect extends Rect {
  name: string;
  state: SlotState;
  /** The size a reserved slot would take; the caption shows it. */
  size?: { width: number; height: number };
}

export interface SlotLayout {
  axis: SlotAxis;
  slots: SlotRect[];
  /** True when the slots come from the sidecar, false when the preview found them. */
  isDeclared: boolean;
}

const MAX_GENERIC_SLOTS = 6;
const MEDIA = 'img, svg, video, canvas, input, textarea, select, iframe, [role="img"], mat-icon, .material-icons, .material-symbols-outlined';

/** True when the element shows text or media. An empty box is "kept empty" space. */
export function hasVisibleContent(element: Element): boolean {
  if (element.textContent?.trim()) return true;
  return [...element.querySelectorAll(MEDIA)].some((media) => !!boxOf(media));
}

const toRect = (box: DOMRect): Rect => ({ x: box.x, y: box.y, width: box.width, height: box.height });

/**
 * Generic slots for a component with no sidecar slots: go down from the host while there is one
 * child; the first element with 2 to 6 children gives one slot per child.
 */
function detectSlots(host: Element, partSelectors: Record<string, string>): { name: string; element: Element }[] {
  let node: Element = host;
  for (let depth = 0; depth < 8; depth++) {
    const children = layoutChildren(node);
    if (children.length === 1) {
      node = children[0];
      continue;
    }
    if (children.length < 2 || children.length > MAX_GENERIC_SLOTS) return [];
    const bases = children.map((element) => slotWords(element, partSelectors));
    if (bases.every((base) => base === bases[0])) return children.map((element, index) => ({ name: `item ${index + 1}`, element }));
    const used = new Map<string, number>();
    return children.map((element) => {
      const base = slotWords(element, partSelectors);
      const count = (used.get(base) ?? 0) + 1;
      used.set(base, count);
      return { name: count > 1 ? `${base} ${count}` : base, element };
    });
  }
  return [];
}

function sizeOf(spec: SlotSpec, memory: Map<string, { width: number; height: number }>): { width: number; height: number } {
  if (typeof spec.size === 'object') return spec.size;
  const last = memory.get(spec.name);
  return { width: spec.size ?? last?.width ?? 24, height: spec.size ?? last?.height ?? 24 };
}

/**
 * Measures the layout slots of the component. `reserved` names the sidecar slots whose reserve
 * input is on. `memory` keeps the last size per slot, so a reserved slot keeps its size.
 */
export function measureSlots(
  host: Element,
  specs: SlotSpec[],
  reserved: string[],
  partSelectors: Record<string, string>,
  memory: Map<string, { width: number; height: number }>,
): SlotLayout {
  const isDeclared = specs.length > 0;
  const found = isDeclared
    ? specs.map((spec) => ({ spec, element: findPart(host, spec.part) }))
    : detectSlots(host, partSelectors).map(({ name, element }) => ({ spec: { name, part: '' } as SlotSpec, element: element as Element | null }));
  const boxes = found.flatMap(({ element }) => (element ? [toRect(boxOf(element)!)] : []));
  if (!boxes.length) return { axis: 'row', slots: [], isDeclared };
  const axis = inferSlotAxis(boxes, 'row');
  const band = unionRect(boxes);
  const slots: SlotRect[] = [];
  let previous: Rect | null = null;
  found.forEach(({ spec, element }, index) => {
    const name = spec.caption ?? spec.name;
    if (element) {
      const box = toRect(boxOf(element)!);
      memory.set(spec.name, { width: box.width, height: box.height });
      previous = bandRect(box, axis, band);
      slots.push({ name, state: hasVisibleContent(element) ? 'shown' : 'kept', ...roundRect(previous) });
    } else if (reserved.includes(spec.name)) {
      const nextElement = found.slice(index + 1).find((item) => item.element)?.element;
      const next = nextElement ? toRect(boxOf(nextElement)!) : null;
      const size = sizeOf(spec, memory);
      previous = reservedRect(axis, size, band, previous, next);
      slots.push({ name, state: 'reserved', size, ...roundRect(previous) });
    }
  });
  return { axis, slots, isDeclared };
}
