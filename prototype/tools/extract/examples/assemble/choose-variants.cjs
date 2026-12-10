/*
 * The axes of the variant grid of a component page. Candidates: union or enum inputs with 2 to 4
 * options, and boolean inputs. Default axes: the first 2 candidates, unions before booleans, each in
 * anatomy-section order, then in declaration order. Front-matter `variants: [a, b]` overrides this,
 * and may also name a union with more options. The grid has at most 24 cells.
 */
const MAX_CELLS = 24;
const MAX_OPTIONS = 4;
const MAX_AXES = 2;

const isUnion = (input) => (input.widget === 'segmented' || input.widget === 'select') && Array.isArray(input.options) && input.options.length > 1;
const isBoolean = (input) => input.widget === 'switch';

function valuesOf(input) {
  return isBoolean(input) ? [false, true] : [...input.options];
}

function rankOf(entry) {
  const sectionOrder = (entry.anatomy.sections || []).flatMap((section) => section.inputs);
  return (input) => {
    const inSection = sectionOrder.indexOf(input.name);
    return [isUnion(input) ? 0 : 1, inSection < 0 ? sectionOrder.length : inSection, entry.inputs.indexOf(input)];
  };
}

function compareRanks(first, second) {
  for (let at = 0; at < first.length; at += 1) if (first[at] !== second[at]) return first[at] - second[at];
  return 0;
}

/**
 * Keeps the cell count at MAX_CELLS by cutting values of the last axis (the first axis stays whole).
 * Returns the cut, `{ input, shown, total }`, for the grid caption, or null.
 */
function capCells(axes) {
  const cells = () => axes.reduce((total, axis) => total * axis.values.length, 1);
  if (cells() <= MAX_CELLS) return null;
  const last = axes[axes.length - 1];
  const total = last.values.length;
  last.values = last.values.slice(0, Math.max(1, Math.floor(MAX_CELLS / (cells() / total))));
  return { input: last.input, shown: last.values.length, total };
}

/**
 * @param requested  front-matter `variants` (input names) or undefined
 * @param warn       (message) => void
 * Returns { axes: [{ input, values }], cells, cut, source: 'front-matter' | 'auto' } or null.
 */
function chooseVariants(entry, requested, warn) {
  const inputs = entry.inputs.filter((input) => !input.docOnly);
  let axes;
  if (requested) {
    axes = requested.map((name) => {
      const input = inputs.find((candidate) => candidate.name === name);
      if (!input || !(isUnion(input) || isBoolean(input))) warn(`variants: "${name}" is not a union, enum or boolean input of ${entry.className}`);
      return input && (isUnion(input) || isBoolean(input)) ? { input: name, values: valuesOf(input) } : null;
    }).filter(Boolean);
  } else {
    const rank = rankOf(entry);
    axes = inputs.filter((input) => isBoolean(input) || (isUnion(input) && input.options.length <= MAX_OPTIONS))
      .sort((first, second) => compareRanks(rank(first), rank(second)))
      .slice(0, MAX_AXES)
      .map((input) => ({ input: input.name, values: valuesOf(input) }));
  }
  if (!axes.length) return null;
  const cut = capCells(axes);
  const cells = axes.reduce((total, axis) => total * axis.values.length, 1);
  return { axes, cells, cut, source: requested ? 'front-matter' : 'auto' };
}

module.exports = { chooseVariants, MAX_CELLS };
