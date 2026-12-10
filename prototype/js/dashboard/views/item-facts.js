// @ts-check
/*
 * The shape of an entity in its item view, by kind: the selector, the members of an interface or
 * an enum, the methods and properties of a service or class, the definition of a type, the
 * signature of a function, the value type of a token or constant. Types show as plain code text.
 */
import { esc } from '../../core/dom.js';

/** @typedef {{ label: string, html: string }} Fact */

const code = (text) => `<code>${esc(text)}</code>`;
const block = (text) => `<pre class="fact-code"><code>${esc(text)}</code></pre>`;

/** One row of a member list: the name and its type or value. */
function memberRowsHtml(rows) {
  return `<ul class="fact-members">${rows.map(([name, detail]) => `<li><span class="fact-member">${esc(name)}</span>${detail ? `<code class="fact-type">${esc(detail)}</code>` : ''}</li>`).join('')}</ul>`;
}

/** The members of an interface ("label?: string") or an enum ("READ = 'read'"). */
function membersFact(entity) {
  const members = entity.members || [];
  if (!members.length) return null;
  const isEnum = entity.kind === 'enum';
  const rows = members.map((member) => (isEnum
    ? [member.name, member.value === undefined || member.value === null ? '' : `= ${member.value}`]
    : [`${member.name}${member.optional ? '?' : ''}`, member.type || '']));
  return { label: `Members (${members.length})`, html: memberRowsHtml(rows) };
}

/** The public methods and properties of a service, class, guard, resolver or interceptor. */
function classFacts(entity) {
  const facts = [];
  if (entity.providedIn) facts.push({ label: 'Provided in', html: code(entity.providedIn) });
  if (entity.isAbstract) facts.push({ label: 'Abstract', html: 'Yes. Extend it; do not use it as it is.' });
  const methods = entity.methods || [];
  if (methods.length) facts.push({ label: `Methods (${methods.length})`, html: memberRowsHtml(methods.map((method) => [`${method.isStatic ? 'static ' : ''}${method.name}`, method.signature])) });
  const properties = entity.properties || [];
  if (properties.length) facts.push({ label: `Properties (${properties.length})`, html: memberRowsHtml(properties.map((property) => [property.name, property.type])) });
  return facts;
}

/** The facts of a kind with one value: selector, pipe name, definition, signature, type. */
function singleFacts(entity) {
  const facts = [];
  if (entity.selector) facts.push({ label: 'Selector', html: code(entity.selector) });
  if (entity.pipeName) facts.push({ label: 'Pipe name', html: code(entity.pipeName) });
  if (entity.isFunctional && entity.type) facts.push({ label: 'Type', html: code(entity.type) });
  if (entity.definition) facts.push({ label: 'Definition', html: block(entity.definition) });
  if (entity.signature) facts.push({ label: 'Signature', html: block(entity.signature) });
  if (!entity.isFunctional && entity.type && ['token', 'constant'].includes(entity.kind)) facts.push({ label: 'Value type', html: code(entity.type) });
  if (entity.initializer) facts.push({ label: 'Value', html: block(entity.initializer) });
  if (entity.description) facts.push({ label: 'Description', html: esc(entity.description) });
  return facts;
}

/**
 * The facts of an entity, in the order they show.
 *
 * @param {InventoryEntity} entity
 * @returns {Fact[]}
 */
export function entityFacts(entity) {
  const facts = singleFacts(entity);
  const members = membersFact(entity);
  if (members) facts.push(members);
  return [...facts, ...classFacts(entity)];
}

/**
 * The facts as a definition list, or '' when there are none.
 *
 * @param {Fact[]} facts
 * @returns {string}
 */
export function factsHtml(facts) {
  if (!facts.length) return '';
  return `<dl class="facts">${facts.map((fact) => `<div class="fact"><dt>${esc(fact.label)}</dt><dd>${fact.html}</dd></div>`).join('')}</dl>`;
}
