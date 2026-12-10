/*
 * The host template that shows a child inside its parent (`entry.parentHost`). The preview build
 * compiles it AOT (preview/tools/generate/write-hosts.cjs), so content queries and DI work.
 *   - A child that a parent queries or injects: `<parent> <child>…</child> x3 </parent>`. The parent's
 *     other structural children (for example step labels next to step contents) are added too, so
 *     the parent has what it needs. A list query gets 3 children, a single query 1.
 *   - A structural directive with no parent: `<ng-template child #neoTemplate>` and an outlet.
 * Required inputs get their sample (first sample set, else the input sample) through `values`.
 * Returns null when the entry needs no host.
 */
const { parseSelector, isStructural } = require('./selector-parts.cjs');
const { sentenceOf } = require('../types/type-sample.cjs');

const LIST_COUNT = 3;
const LABEL_INPUTS = /^(label|title|name|heading|header|text)$/;

/**
 * Words from the selector without its prefix: `acme-tab-item` -> "Tab item",
 * `[acmeStepLabel]` -> "Step label". Else the class name words.
 */
function textOf(entry) {
  const part = parseSelector(entry.selector)[0] || { tag: null, attributes: [] };
  const attribute = part.attributes[0];
  const isOwnTag = part.tag && part.tag !== 'ng-template' && !attribute;
  const raw = isOwnTag ? part.tag.replace(/^[a-z0-9]+-(?=.)/, '') : (attribute || '').replace(/^[a-z0-9]+(?=[A-Z])/, '');
  return sentenceOf(raw || entry.name);
}

function requiredValues(entry) {
  const sets = (entry.anatomy && entry.anatomy.samples) || {};
  const first = sets[Object.keys(sets)[0]] || {};
  const values = {};
  entry.inputs.filter((input) => input.required).forEach((input) => {
    const value = first[input.name] !== undefined ? first[input.name] : input.sample;
    if (value !== undefined) values[input.name] = value;
  });
  return values;
}

/** `[name]="values['<id>']['name']"` for each required input; a label input gets the text as an attribute. */
function bindingsOf(entry, values, number) {
  const own = requiredValues(entry);
  const bindings = [];
  if (Object.keys(own).length) values[entry.id] = own;
  Object.keys(own).forEach((name) => bindings.push(`[${name}]="values['${entry.id}']['${name}']"`));
  const label = entry.kind === 'component' && entry.inputs.find((input) => LABEL_INPUTS.test(input.name) && input.control === 'text' && !(input.name in own));
  if (label && number) bindings.push(`${label.name}="${textOf(entry)} ${number}"`);
  return bindings;
}

/** The element of an entry: its tag, else ng-template (structural), else a button or a div. */
function elementOf(entry) {
  const part = parseSelector(entry.selector)[0] || { tag: null, attributes: [] };
  const isButton = /trigger|button/i.test(entry.className);
  const tag = isStructural(entry) ? 'ng-template' : part.tag || (isButton ? 'button' : 'div');
  return { tag, attributes: part.attributes };
}

function openTagOf(entry, values, number) {
  const { tag, attributes } = elementOf(entry);
  const parts = [tag, ...attributes, ...bindingsOf(entry, values, number)];
  if (tag === 'button') parts.splice(1, 0, 'type="button"');
  return `<${parts.join(' ')}>`;
}

function markupOf(entry, values, number) {
  return `${openTagOf(entry, values, number)}${textOf(entry)}${number ? ` ${number}` : ''}</${elementOf(entry).tag}>`;
}

function chooseParent(entry, byId) {
  const links = (entry.parents || []).filter((link) => link.via === 'query' || link.via === 'inject');
  const ranked = links.map((link) => byId.get(link.id)).filter(Boolean)
    .sort((a, b) => a.inputs.filter((input) => input.required).length - b.inputs.filter((input) => input.required).length || a.id.localeCompare(b.id));
  return ranked[0] || null;
}

/** The children to put in the parent: the entry itself, plus the parent's other structural children. */
function countChildren(entry, parent, byId) {
  const counted = new Map();
  parent.contentQueries.forEach((query) => {
    const child = query.entityId && byId.get(query.entityId);
    if (!child || counted.has(child.id) || (child !== entry && !isStructural(child))) return;
    counted.set(child.id, query.isMultiple ? LIST_COUNT : 1);
  });
  if (!counted.has(entry.id)) counted.set(entry.id, 1);
  return counted;
}

function buildInParent(entry, parent, byId) {
  const values = {};
  const counted = countChildren(entry, parent, byId);
  const lines = [];
  for (let number = 1; number <= Math.max(...counted.values()); number++) {
    counted.forEach((count, id) => { if (number <= count) lines.push(`  ${markupOf(byId.get(id), values, count > 1 ? number : 0)}`); });
  }
  const open = openTagOf(parent, values, 0);
  const close = `</${elementOf(parent).tag}>`;
  return { parentId: parent.id, template: [open, ...lines, close].join('\n'), values, uses: [parent.id, ...counted.keys()] };
}

function buildParentHost(entry, byId) {
  const parent = chooseParent(entry, byId);
  if (parent) return buildInParent(entry, parent, byId);
  if (!isStructural(entry)) return null;
  const values = {};
  const markup = markupOf(entry, values, 0).replace('<ng-template', '<ng-template #neoTemplate');
  return { parentId: null, template: `${markup}\n<ng-container [ngTemplateOutlet]="neoTemplate" />`, values, uses: [entry.id] };
}

module.exports = { buildParentHost };
