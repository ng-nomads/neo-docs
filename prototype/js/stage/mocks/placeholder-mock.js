// @ts-check
/**
 * Components without a faithful mock get a spec card: the tag, one row per note with the live values,
 * and the content slots. Each row is the part its note points at, so the notes still work.
 */
import { esc } from '../../core/dom.js';
import { inputKind } from '../../core/library-state.js';

function placeholderValueHtml(entry, values, name) {
  const value = values[name];
  const input = entry.inputs.find((candidate) => candidate.name === name);
  if (value === '' || value == null) return '<span class="q">Not set</span>';
  if (/icon/i.test(name) && inputKind(input) === 'text') return `<span class="ms" aria-hidden="true">${esc(value)}</span><span>${esc(value)}</span>`;
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  if (typeof value === 'object') return `<span>${esc(JSON.stringify(value))}</span>`;
  return `<span>${esc(value)}</span>`;
}

/**
 * Makes the HTML of the placeholder card of a component with no mock.
 *
 * @param {Entry} entry The component.
 * @param {Record<string, any>} values The input values. Any: the types depend on the component.
 * @param {import('./project-content.js').Projected} projected The content sorted by slot.
 * @param {AnatomySection[]} groups The note groups.
 * @returns {string} The HTML.
 */
export function placeholderMock(entry, values, projected, groups) {
  const pair = (name) => `<span class="k">${esc(name)}</span><span class="v">${placeholderValueHtml(entry, values, name)}</span>`;
  const rows = groups.map((group, index) => `<div class="ph-row" data-part="g${index}">${group.inputs.map(pair).join('')}</div>`);
  const slots = entry.slots.map((slot) => {
    const text = (projected.slots[slot.name] || []).join(' ');
    return `<span class="k mono is-wrap">${esc(slot.select || 'default')}</span><span class="v">${text ? `<span>${esc(text)}</span>` : '<span class="q">Empty</span>'}</span>`;
  });
  const slotBlock = slots.length ? `<div class="ph-group"><p class="ph-cap">Content slots</p><div class="ph-row">${slots.join('')}</div></div>` : '';
  const inputsBlock = rows.length ? `<div class="ph-group"><p class="ph-cap">Inputs</p>${rows.join('')}</div>` : '<div class="ph-group"><p class="ph-cap">No inputs</p></div>';
  return `<div class="ph" data-part="root">
    <div class="ph-head"><span class="ph-sel">&lt;${esc(entry.selector.split(',')[0].trim())}&gt;</span><span class="ph-cls">${esc(entry.className)}</span></div>
    ${inputsBlock}${slotBlock}
    <p class="ph-foot"><span class="ms" aria-hidden="true">visibility_off</span><span>No live preview yet. The values and slots above are real and update as you edit.</span></p></div>`;
}
