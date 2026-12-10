/**
 * The nodes strategy (PLAN.md 5.3): the content HTML becomes DOM nodes, each top-level node goes
 * to the `<ng-content>` slot whose selector it matches, and the result is `projectableNodes`.
 * The sandbox is the security boundary. The clean-up below gives clear, safe content anyway.
 */
const BLOCKED_ELEMENTS = 'script, iframe, frame, object, embed, link, meta, base, style, template';
const URL_ATTRIBUTES = ['href', 'src', 'xlink:href', 'action', 'formaction'];

function cleanTree(root: DocumentFragment): void {
  root.querySelectorAll(BLOCKED_ELEMENTS).forEach((element) => element.remove());
  root.querySelectorAll('*').forEach((element) => {
    for (const attribute of [...element.attributes]) {
      const name = attribute.name.toLowerCase();
      const isEvent = name.startsWith('on');
      const isBadUrl = URL_ATTRIBUTES.includes(name) && /^\s*(javascript|data|vbscript):/i.test(attribute.value);
      if (isEvent || isBadUrl) element.removeAttribute(attribute.name);
    }
  });
}

/** True when the node goes to the slot with this selector. `ngProjectAs` wins over the tag. */
function matchesSlot(node: Element, selector: string): boolean {
  const projectAs = node.getAttribute('ngProjectAs');
  if (projectAs) return projectAs.trim() === selector.trim();
  try {
    return node.matches(selector);
  } catch {
    return false;
  }
}

/** One list of nodes per selector of `ngContentSelectors`, in the same order. */
export function contentNodes(html: string, selectors: readonly string[]): Node[][] {
  const slots: Node[][] = selectors.map(() => []);
  if (!html.trim() || !selectors.length) return slots;
  const template = document.createElement('template');
  template.innerHTML = html;
  cleanTree(template.content);
  const wildcard = selectors.indexOf('*');
  for (const node of [...template.content.childNodes]) {
    if (node.nodeType === Node.TEXT_NODE && !node.textContent?.trim()) continue;
    let index = -1;
    if (node instanceof Element) {
      index = selectors.findIndex((selector) => selector !== '*' && matchesSlot(node, selector));
    }
    if (index < 0) index = wildcard;
    if (index >= 0) slots[index].push(document.adoptNode(node));
  }
  return slots;
}
