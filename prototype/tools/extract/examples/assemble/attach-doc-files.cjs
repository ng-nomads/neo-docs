/*
 * Decides which component an examples file documents, and merges its front-matter into the docs data.
 *
 * Owner, first rule that matches:
 *   1. front-matter `component: ClassName`;
 *   2. the only component (or the only component or directive) in the same folder;
 *   3. folder name = file base name of a component (`text-input/` -> `text-input.component.ts`);
 *   4. else the file is a pattern page. Its group is its folder name.
 *
 * Front-matter (all optional): `component`, `title`, `anatomy: { parts, slots, notes }`, `variants: [input, input]`.
 * It wins over the same keys of a `*.docs.json` file, which stays as a fallback.
 */
const path = require('path');
const { normalizeSidecar } = require('../../anatomy/read-sidecars.cjs');

const FRONT_MATTER_KEYS = ['component', 'title', 'anatomy', 'variants'];
const ANATOMY_KEYS = ['parts', 'slots', 'notes'];

/** `text-input.component.ts` -> `text-input`. */
const fileBaseOf = (filePath) => path.basename(filePath).split('.')[0];

function only(list) {
  return list.length === 1 ? list[0] : null;
}

function findOwner(doc, classes, problem) {
  const named = doc.frontMatter.component;
  if (named) {
    const found = classes.find((item) => item.className === named);
    if (!found) problem(`component: ${named} is not a component or directive of the library`);
    return found || null;
  }
  const sameFolder = classes.filter((item) => path.dirname(item.file) === doc.folder);
  const inFolder = only(sameFolder.filter((item) => item.kind === 'component')) || only(sameFolder);
  if (inFolder) return inFolder;
  const folderName = path.basename(doc.folder);
  const byName = classes.filter((item) => fileBaseOf(item.file) === folderName);
  const match = only(byName.filter((item) => item.kind === 'component')) || only(byName);
  if (!match && byName.length > 1) problem(`folder "${folderName}" matches ${byName.map((item) => item.className).join(', ')}; add front-matter component: <ClassName>`);
  return match;
}

function checkFrontMatter(frontMatter, problem) {
  Object.keys(frontMatter).filter((key) => !FRONT_MATTER_KEYS.includes(key)).forEach((key) => problem(`front-matter key "${key}" is not known (known: ${FRONT_MATTER_KEYS.join(', ')})`, 'warning'));
  const anatomy = frontMatter.anatomy || {};
  Object.keys(anatomy).filter((key) => !ANATOMY_KEYS.includes(key)).forEach((key) => problem(`front-matter anatomy.${key} is not known (known: ${ANATOMY_KEYS.join(', ')})`, 'warning'));
  if (frontMatter.variants !== undefined && !(Array.isArray(frontMatter.variants) && frontMatter.variants.every((name) => typeof name === 'string'))) {
    problem('front-matter variants must be a list of input names, for example [appearance, mode]');
  }
}

/** `anatomy.notes` as [title, names] pairs, or null when it is missing or has the wrong shape. */
function readNotes(anatomy, problem) {
  if (anatomy.notes === undefined) return null;
  const notes = anatomy.notes;
  const isMap = notes && typeof notes === 'object' && !Array.isArray(notes);
  const isValid = isMap && Object.values(notes).every((names) => Array.isArray(names) && names.every((name) => typeof name === 'string'));
  if (!isValid) {
    problem('front-matter anatomy.notes must be a map of note title to a list of input names, for example { Pick a style: [variant, size] }');
    return null;
  }
  const pairs = Object.entries(notes);
  return pairs.length ? pairs : null;
}

function mergeNotes(base, doc, pairs) {
  if (!pairs) return {};
  if (base.exampleNotes) return { exampleNotesIgnored: [...(base.exampleNotesIgnored || []), doc.label] };
  return { exampleNotes: { file: doc.label, pairs } };
}

function mergeFrontMatter(sidecars, className, doc, pairs) {
  const base = sidecars.get(className) || { ...normalizeSidecar({ component: className }), file: doc.label };
  const anatomy = doc.frontMatter.anatomy || {};
  sidecars.set(className, {
    ...base,
    slots: anatomy.slots || base.slots,
    parts: anatomy.parts || base.parts || {},
    variants: doc.frontMatter.variants || base.variants,
    ...mergeNotes(base, doc, pairs),
  });
}

/**
 * @param docFiles  results of readExampleFile (README files first, so `*.examples.md` wins)
 * @param classes   [{ className, kind, file }] of the library components and directives
 * @param sidecars  Map className -> normalized docs file; changed in place
 * Sets `doc.owner` to { kind: 'component', className } or { kind: 'pattern', group }.
 */
function attachDocFiles(docFiles, classes, sidecars) {
  for (const doc of docFiles) {
    const problem = (message, level = 'error') => doc.problems.push({ level, file: doc.label, line: 1, message });
    checkFrontMatter(doc.frontMatter, problem);
    const notes = readNotes(doc.frontMatter.anatomy || {}, problem);
    const owner = findOwner(doc, classes, problem);
    if (owner) {
      doc.owner = { kind: 'component', className: owner.className };
      mergeFrontMatter(sidecars, owner.className, doc, notes);
    } else {
      doc.owner = { kind: 'pattern', group: path.basename(doc.folder) };
      if (doc.frontMatter.anatomy || doc.frontMatter.variants) problem('anatomy and variants are for a component file; this file is a pattern page', 'warning');
    }
  }
}

module.exports = { attachDocFiles, fileBaseOf };
