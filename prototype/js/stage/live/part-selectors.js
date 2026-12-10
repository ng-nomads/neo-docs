// @ts-check
/*
 * Where the parts and slots of a real component are: part name -> CSS selector inside the live preview.
 * They come from data only: `anatomy.parts` of the library data (the examples front-matter, or a
 * *.docs.json fallback, merged by the extractor). The sidecar data (data/sidecars.js) gives only the
 * backdrop element and the form value.
 * Parts with no sidecar selector are found by the preview itself (generic parts: label, input,
 * icon, hint, error, button, choice, list). With no part at all, a note points at the component box.
 */
import { stageValueOf } from '../notes/anatomy-groups.js';

export const SIDECARS = window.NEO_SIDECARS || {};

/**
 * The sidecar of a component (PLAN.md 5.4), or an empty one.
 *
 * @param {Entry} entry The component.
 * @returns {Record<string, any>} The sidecar. Any: it is free-form data.
 */
export const sidecarOf = (entry) => SIDECARS[entry.className] || {};

/** "startIcon" -> "start icon": the caption words of a slot. */
const slotCaptionOf = (name) => name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[-_]+/g, ' ').toLowerCase();

/**
 * What the preview measures for this component: the sidecar parts, the layout slots of the
 * library data (`anatomy.slots`), the backdrop element, and the reservable slots whose doc-only
 * reserve input is on (drawn hatched where they would go).
 * /
 *
 * @param {Entry} entry The component.
 * @returns {{ parts: Record<string, any>, slots: object[], backdrop: string | undefined, reserved: string[] }} The measure request for the preview.
 */
export function measureRequestOf(entry) {
  const anatomy = sidecarOf(entry).anatomy || {};
  const parts = (entry.anatomy && entry.anatomy.parts) || {};
  const specs = (entry.anatomy && entry.anatomy.slots) || [];
  const slots = specs.map(({ name, part, caption, size }) => ({ name, part, caption: caption || slotCaptionOf(name), size }));
  const reserved = specs.filter((slot) => slot.reservable && slot.reserveArg && stageValueOf(entry, slot.reserveArg) === true).map((slot) => slot.name);
  return { parts, slots, backdrop: anatomy.backdrop, reserved };
}
