/**
 * A readable name for a slot that the preview found by itself: the part it is (sidecar or generic
 * part selectors), else words from its tag or its first class. Never a library name in the code.
 */
const BEM_TAIL = /(?:__|--)([a-z0-9-]+)$/i;

/** "form-field" -> "form field". */
const words = (text: string) => text.replace(/[-_]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().trim();

function partName(element: Element, partSelectors: Record<string, string>): string | null {
  for (const [name, selector] of Object.entries(partSelectors)) {
    try {
      if (element.matches(selector)) return name;
    } catch {
      /* A bad selector names nothing. */
    }
  }
  return null;
}

/** A tag with a prefix (`xyz-form-field`) loses the prefix: "form field". */
function tagWords(element: Element): string | null {
  const tag = element.tagName.toLowerCase();
  if (!tag.includes('-')) return null;
  return words(tag.slice(tag.indexOf('-') + 1));
}

/** The last BEM part of the first class (`card__header` -> "header"), else the class itself. */
function classWords(element: Element): string | null {
  const first = [...element.classList].find((name) => !/^(ng-|neo-|cdk-|mat-mdc-|mdc-)/.test(name) && name.length > 2);
  if (!first) return null;
  const tail = first.match(BEM_TAIL);
  if (tail) return words(tail[1]);
  const parts = first.split('-');
  return words(parts.length >= 3 && parts[0].length <= 4 ? parts.slice(1).join('-') : first);
}

/** A name for the slot element. Generic parts first, then the tag, the class, the role, the tag name. */
export function slotWords(element: Element, partSelectors: Record<string, string>): string {
  const own = partName(element, partSelectors);
  if (own) return own;
  const single = element.children.length === 1 ? partName(element.children[0], partSelectors) : null;
  return single ?? classWords(element) ?? tagWords(element) ?? element.getAttribute('role') ?? element.tagName.toLowerCase();
}
