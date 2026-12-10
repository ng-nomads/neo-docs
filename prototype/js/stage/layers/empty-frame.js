// @ts-check
/*
 * The frame of a component that renders nothing, even with sample values: its selector, and one
 * dashed slot per content slot (from the library data), so the stage still reads as an anatomy.
 * It shows only while the live preview reports "empty" (CSS: .stage[data-live-status='empty']).
 */
import { esc } from '../../core/dom.js';
import { BY_ID, contentOf, displayName, inputKind } from '../../core/library-state.js';

function emptySlotHtml(slot) {
  const name = slot.select ? slot.select : 'default content';
  return `<div class="ef-slot"><span class="ef-slot-name">${esc(name)}</span></div>`;
}

/**
 * "Renders nothing until …": content, a value, or its parent. Same order as the preview card
 * (preview/src/app/report/explain-error.ts).
 *
 * @param {Entry} entry The component.
 * @returns {string} The reason.
 */
function emptyReasonOf(entry) {
  if (entry.slots.length && !contentOf(entry).trim()) return 'Renders nothing until it gets content. Add `content` in its docs file.';
  const unset = entry.inputs.find((input) => input.default === undefined && inputKind(input) === 'none');
  if (unset) return `Renders nothing until \`${unset.name}\` (${unset.type}) has a value. Add it to \`args\` in its docs file.`;
  const parent = (entry.parents || [])[0];
  if (parent && BY_ID.has(parent.id)) return `Renders nothing on its own. It is a part of <${BY_ID.get(parent.id).selector.split(',')[0].trim()}>.`;
  return entry.inputs.length ? 'Renders nothing until it opens, or with other input values.' : 'Renders nothing on its own. It is opened or filled by code.';
}

/**
 * Makes the HTML of the frame that shows when a component renders nothing.
 *
 * @param {Entry} entry The component.
 * @returns {string} The HTML.
 */
export function emptyFrameHtml(entry) {
  const selector = entry.selector.split(',')[0].trim();
  const slots = entry.slots.length
    ? entry.slots.map(emptySlotHtml).join('')
    : '<div class="ef-slot is-none"><span class="ef-slot-name">No content slots</span></div>';
  const why = emptyReasonOf(entry);
  return `<div class="empty-frame" role="note" aria-label="${esc(displayName(entry))} shows nothing">
    <p class="ef-tag"><span class="ef-bracket">&lt;</span>${esc(selector)}<span class="ef-bracket">&gt;</span></p>
    <div class="ef-slots">${slots}</div>
    <p class="ef-why">${esc(why)}</p></div>`;
}
