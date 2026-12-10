/*
 * Slots and doc-only args from a docs file. A reservable slot makes the doc-only arg
 * `reserve<Name>Space` (boolean, false). It never reaches the component; the stage uses it to
 * keep room for the slot, and a section can list it like any input.
 */
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

const reserveArgName = (slotName) => `reserve${capitalize(slotName)}Space`;

function makeSlots(sidecar) {
  return sidecar.slots.map((slot) => {
    const result = { name: slot.name, part: slot.part || null, reservable: !!slot.reservable };
    if (slot.size !== undefined) result.size = slot.size;
    if (result.reservable) result.reserveArg = reserveArgName(slot.name);
    return result;
  });
}

function makeDocArgs(slots) {
  return slots.filter((slot) => slot.reservable).map((slot) => ({
    name: slot.reserveArg,
    docOnly: true,
    slot: slot.name,
    type: 'boolean',
    control: 'boolean',
    widget: 'switch',
    required: false,
    defaultValue: false,
    doc: `Keeps room for the \`${slot.name}\` slot, so the layout does not move when the slot fills. Docs only; the component does not get this value.`,
  }));
}

module.exports = { reserveArgName, makeSlots, makeDocArgs };
