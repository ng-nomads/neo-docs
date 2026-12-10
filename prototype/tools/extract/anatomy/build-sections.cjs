/*
 * The sections of one component, from the first source that has any:
 *   1. `@anatomy` tags in the library source      -> source "tags"
 *   2. `anatomy.notes` in the front-matter of an examples file -> source "examples"
 *   3. the `anatomy` map (or legacy groups) of the docs file -> source "sidecar"
 *   4. automatic grouping                          -> source "auto"
 * Tags win over examples notes, and examples notes win over the docs file. The docs file can still add doc-only args (reserve<Name>Space)
 * to a tagged component.
 */
const { makeAutoSections } = require('./auto-sections.cjs');

/** Adds `name` to the section called `title`. Creates the section at the end when it is new. */
function addToSection(sections, title, name, extra = {}) {
  let section = sections.find((candidate) => candidate.title === title);
  if (!section) {
    section = { title, inputs: [], ...extra };
    sections.push(section);
  }
  if (!section.inputs.includes(name)) section.inputs.push(name);
}

function sectionsFromTags(className, inputs, gaps) {
  const sections = [];
  inputs.filter((input) => input.anatomyTag).forEach((input) => {
    const tag = input.anatomyTag;
    tag.problems.forEach((problem) => gaps.push(`${className}.${input.name}: @anatomy ${problem}`));
    if (!tag.title) return;
    if (input.widget === 'none') {
      gaps.push(`${className}.${input.name}: tagged @anatomy "${tag.title}" but type ${input.type} cannot be edited, so it is not shown`);
      return;
    }
    addToSection(sections, tag.title, input.name, { order: tag.order });
    const section = sections.find((candidate) => candidate.title === tag.title);
    if (tag.order !== undefined) section.order = Math.min(section.order ?? tag.order, tag.order);
  });
  return sections;
}

/** Sections with `order=N` move to position N. The others keep their first-appearance order. */
function applyOrder(sections) {
  const ordered = sections.filter((section) => section.order === undefined);
  sections.filter((section) => section.order !== undefined).sort((first, second) => first.order - second.order)
    .forEach((section) => ordered.splice(Math.min(section.order - 1, ordered.length), 0, section));
  return ordered.map(({ order, ...rest }) => rest);
}

/** A name from a docs file: a real editable input, a doc arg, or a gap. Returns true when it can be used. */
function isKnownName(className, title, name, known, gaps, origin = 'docs file section') {
  const knownInput = known.get(name);
  if (knownInput && knownInput.widget !== 'none') return true;
  gaps.push(knownInput ? `${className}: ${origin} "${title}" lists ${name}, which cannot be edited (type ${knownInput.type})` : `${className}: ${origin} "${title}" lists ${name}, which is not an input or doc arg`);
  return false;
}

/** Sections from `[title, names]` pairs. `origin` names the source in the gap messages. */
function sectionsFromPairs(className, pairs, known, gaps, origin) {
  const sections = [];
  pairs.forEach(([title, names, group]) => {
    const usable = names.filter((name) => isKnownName(className, title, name, known, gaps, origin));
    if (!usable.length) return;
    sections.push({ title, inputs: usable, ...(group && group.part ? { part: group.part } : {}), ...(group && group.side ? { side: group.side } : {}) });
  });
  return sections;
}

function sectionsFromSidecar(className, sidecar, known, gaps) {
  const pairs = sidecar.anatomyMap.length ? sidecar.anatomyMap : sidecar.legacyGroups.map((group) => [group.title, group.inputs, group]);
  return sectionsFromPairs(className, pairs, known, gaps, 'docs file section');
}

/** Notes from the examples front-matter (`anatomy.notes`). Several files: the first wins, the others make a gap. */
function sectionsFromExamples(className, sidecar, known, gaps) {
  const notes = sidecar && sidecar.exampleNotes;
  if (!notes) return [];
  (sidecar.exampleNotesIgnored || []).forEach((file) => gaps.push(`${className}: anatomy.notes of ${file} ignored because ${notes.file} sets notes for this component first`));
  return sectionsFromPairs(className, notes.pairs, known, gaps, `examples file ${notes.file} note`);
}

/** Adds doc-only args from a lower source to tag sections. Real inputs there are ignored: tags win. */
function addDocArgsToTagSections(className, sections, pairs, docArgNames, gaps, origin = 'docs file section') {
  pairs.forEach(([title, names]) => {
    const ignored = names.filter((name) => !docArgNames.has(name));
    names.filter((name) => docArgNames.has(name)).forEach((name) => addToSection(sections, title, name));
    if (ignored.length) gaps.push(`${className}: ${origin} "${title}" lists ${ignored.join(', ')}; ignored because @anatomy tags win`);
  });
}

/** Part, side and note from the docs file `sections` map. */
function addSectionDetails(sections, sidecar) {
  sections.forEach((section) => {
    const details = sidecar.sections[section.title] || {};
    ['part', 'side', 'note'].forEach((key) => { if (details[key] !== undefined) section[key] = details[key]; });
  });
}

function buildSections({ className, inputs, sidecar, docArgNames, known, gaps }) {
  const hasSidecarSections = sidecar && (sidecar.anatomyMap.length || sidecar.legacyGroups.length);
  let sections = sectionsFromTags(className, inputs, gaps);
  let source = 'tags';
  if (sections.length) {
    if (sidecar) addDocArgsToTagSections(className, sections, sidecar.anatomyMap, docArgNames, gaps);
    if (sidecar && sidecar.exampleNotes) addDocArgsToTagSections(className, sections, sidecar.exampleNotes.pairs, docArgNames, gaps, `examples file ${sidecar.exampleNotes.file} note`);
    sections = applyOrder(sections);
  } else if ((sections = sectionsFromExamples(className, sidecar, known, gaps)).length) {
    source = 'examples';
    if (hasSidecarSections) gaps.push(`${className}: docs file anatomy ignored because examples file ${sidecar.exampleNotes.file} notes win`);
  } else if (hasSidecarSections) {
    sections = sectionsFromSidecar(className, sidecar, known, gaps);
    source = 'sidecar';
  } else {
    sections = makeAutoSections(inputs);
    source = 'auto';
  }
  if (sidecar) addSectionDetails(sections, sidecar);
  return { sections, source };
}

module.exports = { buildSections };
