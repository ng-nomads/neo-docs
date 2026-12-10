/*
 * Offline lint of the examples (part of `neo-docs check`). Warnings only:
 *   - an example with no description;
 *   - more than 6 examples for one component;
 *   - an example that only changes one boolean or union input of its root component, compared with
 *     another example of the same component or with the defaults: the variant grid shows that already.
 */
const MAX_EXAMPLES = 6;
const GRID_WIDGETS = ['switch', 'segmented', 'select'];

/**
 * What the root element sets: `label` -> '="Email"', `[mode]` -> '[]="mode"', `(saved)` -> '()=...',
 * and its content text. `html` is the template, for the content slice.
 */
function rootSignature(element, html) {
  const settings = new Map();
  element.attributes.forEach((attribute) => settings.set(attribute.name, `="${attribute.value}"`));
  element.inputs.forEach((binding) => settings.set(binding.name, `[]="${binding.value.source}"`));
  element.outputs.forEach((binding) => settings.set(`(${binding.name})`, `()="${binding.handler.source}"`));
  element.references.forEach((reference) => settings.set(`#${reference.name}`, reference.value));
  const start = element.startSourceSpan.end.offset;
  const end = element.endSourceSpan ? element.endSourceSpan.start.offset : start;
  return { settings, content: html.slice(start, end).replace(/\s+/g, ' ').trim() };
}

/** The one setting that differs, or null when none or more than one differ. */
function onlyDifference(first, second) {
  if (first.content !== second.content) return null;
  const names = new Set([...first.settings.keys(), ...second.settings.keys()]);
  const differing = [...names].filter((name) => first.settings.get(name) !== second.settings.get(name));
  return differing.length === 1 ? differing[0] : null;
}

const DEFAULTS = { title: 'the defaults', root: { signature: { settings: new Map(), content: '' } } };

/**
 * @param examples    [{ id, title, description, file, line, ownerEntryId, root: { entryId, signature } | null }]
 * @param entriesById Map entry id -> entry
 */
function lintExamples(examples, entriesById) {
  const warnings = [];
  const warn = (example, message) => warnings.push({ level: 'warning', file: example.file, line: example.line, message });
  examples.filter((example) => !example.description).forEach((example) => warn(example, `example "${example.title}" has no description`));
  const byOwner = new Map();
  examples.filter((example) => example.ownerEntryId).forEach((example) => byOwner.set(example.ownerEntryId, [...(byOwner.get(example.ownerEntryId) || []), example]));
  byOwner.forEach((list, entryId) => {
    if (list.length > MAX_EXAMPLES) warn(list[MAX_EXAMPLES], `${entriesById.get(entryId).className} has ${list.length} examples; keep at most ${MAX_EXAMPLES} and let the variant grid show the rest`);
  });
  const withRoot = examples.filter((example) => example.root);
  withRoot.forEach((example, at) => {
    const entry = entriesById.get(example.root.entryId);
    const earlier = [DEFAULTS, ...withRoot.slice(0, at).filter((other) => other.root.entryId === example.root.entryId)];
    for (const other of earlier) {
      const name = onlyDifference(example.root.signature, other.root.signature);
      const input = name && entry.inputs.find((candidate) => candidate.name === name);
      if (input && GRID_WIDGETS.includes(input.widget)) {
        warn(example, `example "${example.title}" only changes ${name} compared with ${other === DEFAULTS ? other.title : `"${other.title}"`}; the variant grid covers it`);
        break;
      }
    }
  });
  return warnings;
}

module.exports = { lintExamples, rootSignature, MAX_EXAMPLES };
