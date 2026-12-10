/**
 * Arrows must never aim at an element the user cannot see. A native control that is drawn
 * transparent (opacity 0, visibility hidden) or that has no size is replaced by what the user
 * sees in its place: the largest painted element in its nearest visible ancestor.
 */
const MIN_SIZE = 2;

/** True when the element shows on the page: it has a size, and no opacity 0 or hidden style. */
export function isSeen(element: Element): boolean {
  const rect = element.getBoundingClientRect();
  if (rect.width < MIN_SIZE || rect.height < MIN_SIZE) return false;
  const check = (element as Element & { checkVisibility?: (options: object) => boolean }).checkVisibility;
  if (check) return check.call(element, { opacityProperty: true, visibilityProperty: true });
  const style = getComputedStyle(element);
  return style.visibility !== 'hidden' && Number(style.opacity) > 0;
}

/** True when the element draws something of its own: a border, a background or a graphic. */
function isPainted(element: Element): boolean {
  if (/^(svg|img|canvas|mat-icon)$/i.test(element.tagName)) return true;
  const style = getComputedStyle(element);
  const hasBorder = parseFloat(style.borderTopWidth) > 0 && !/rgba\(.*,\s*0\)|transparent/.test(style.borderTopColor);
  const hasFill = !/rgba\(.*,\s*0\)|transparent/.test(style.backgroundColor) || style.backgroundImage !== 'none';
  return hasBorder || hasFill;
}

/** The element itself when seen; else the painted element that stands in for it. Null when none. */
export function seenStandIn(element: Element, host: Element): Element | null {
  if (isSeen(element)) return element;
  const rect = element.getBoundingClientRect();
  const isHostOnly = (rect.width < MIN_SIZE || rect.height < MIN_SIZE) && element.children.length > 0;
  if (isHostOnly && getComputedStyle(element).visibility !== 'hidden') return element;
  let ancestor = element.parentElement;
  while (ancestor && host.contains(ancestor) && !isSeen(ancestor)) ancestor = ancestor.parentElement;
  if (!ancestor || !host.contains(ancestor)) return null;
  const painted = [...ancestor.querySelectorAll('*')].slice(0, 60)
    .filter((candidate) => candidate !== element && isSeen(candidate) && isPainted(candidate))
    .map((candidate) => ({ candidate, area: candidate.getBoundingClientRect().width * candidate.getBoundingClientRect().height }))
    .sort((a, b) => b.area - a.area);
  return painted[0]?.candidate ?? ancestor;
}
