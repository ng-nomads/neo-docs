// @ts-check
/* Sorts projected nodes into the component's real slots. Unknown selectors are reported. */

function slotOfNode(entry, node) {
  const projectAs = node.getAttribute('ngProjectAs');
  return entry.slots.find((slot) => slot.select && slot.select.split(',').some((selector) => {
    const wanted = selector.trim();
    if (projectAs) return projectAs.trim() === wanted;
    try { return node.matches(wanted); } catch { return false; }
  }));
}

/**
 * The content of a component, sorted by slot.
 * @typedef {object} Projected
 * @property {Record<string, string[]>} slots The text of each slot, by slot name.
 * @property {{ what: string, text: string }[]} unmatched The nodes that match no slot: what they are and their text.
 */

/**
 * Sorts the content HTML into the slots of the component.
 *
 * @param {Entry} entry The component.
 * @param {string} source The content HTML.
 * @returns {Projected} The text of each slot and the nodes that match no slot.
 */
export function projectContent(entry, source) {
  const template = document.createElement('template');
  template.innerHTML = source;
  const result = { slots: {}, unmatched: [] };
  const hasDefault = entry.slots.some((slot) => !slot.select);
  const put = (slotName, text) => (result.slots[slotName] = (result.slots[slotName] || []).concat(text));
  template.content.childNodes.forEach((/** @type {any} */ node) => {
    const text = node.textContent.replace(/\s+/g, ' ').trim();
    if (!text) return;
    if (node.nodeType !== 1) {
      if (hasDefault) put('default', text);
      else result.unmatched.push({ what: 'Text', text });
      return;
    }
    const projectAs = node.getAttribute('ngProjectAs');
    const slot = slotOfNode(entry, node);
    if (slot) put(slot.name, text);
    else if (hasDefault && !projectAs) put('default', text);
    else result.unmatched.push({ what: projectAs ? `ngProjectAs="${projectAs}"` : `<${node.localName}>`, text });
  });
  return result;
}
