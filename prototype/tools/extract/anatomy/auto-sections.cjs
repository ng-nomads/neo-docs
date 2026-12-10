/*
 * Automatic sections for a component with no tags and no docs file.
 * Rules: take at most 6 inputs. Required inputs come first, then switches and selects, then
 * numbers and text. Skip inputs that are deprecated, or that need a function, a class instance
 * or an object. Group them by a simple name rule. Inputs keep source order inside a section.
 */
const MAX_AUTO_INPUTS = 6;
const RANK = { switch: 1, segmented: 1, select: 1, number: 2, text: 2 };

const GROUP_RULES = [
  ['Set the content', (input) => /label|name|title|text|placeholder|value|help|hint|description/i.test(input.name)],
  ['Set the state', (input) => input.widget === 'switch' || /disabled|readonly|loading|checked|selected|active/i.test(input.name)],
  ['Pick the style', (input) => input.widget === 'select' || input.widget === 'segmented'],
];
const FALLBACK_GROUP = 'Set the options';
const GROUP_ORDER = [...GROUP_RULES.map(([title]) => title), FALLBACK_GROUP];

const groupOf = (input) => (GROUP_RULES.find(([, matches]) => matches(input)) || [FALLBACK_GROUP])[0];

function pickInputs(inputs) {
  const usable = inputs.map((input, index) => ({ input, index })).filter(({ input }) => RANK[input.widget] && !input.deprecated);
  usable.sort((first, second) => (second.input.required - first.input.required) || (RANK[first.input.widget] - RANK[second.input.widget]) || (first.index - second.index));
  return usable.slice(0, MAX_AUTO_INPUTS).sort((first, second) => first.index - second.index).map(({ input }) => input);
}

function makeAutoSections(inputs) {
  const byTitle = new Map(GROUP_ORDER.map((title) => [title, []]));
  pickInputs(inputs).forEach((input) => byTitle.get(groupOf(input)).push(input.name));
  return GROUP_ORDER.filter((title) => byTitle.get(title).length).map((title) => ({ title, inputs: byTitle.get(title) }));
}

module.exports = { makeAutoSections, MAX_AUTO_INPUTS };
