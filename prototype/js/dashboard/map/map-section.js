// @ts-check
/*
 * The HTML of one base section of the library map: the base (kind icon, name, package or
 * Public/Internal, a sentence such as "Implemented by 24 components"), then its children in a
 * wrapped grid with one rail line from the grid up to the base (solid for extends, dashed for
 * implements, a hollow triangle at the base). A child that also extends or implements other bases
 * says so on a quiet second line. More than SHOW_LIMIT children show "Show all N". Nested bases
 * follow, indented.
 */
import { esc } from '../../core/dom.js';
import { kindNames } from '../../core/entry-kinds.js';
import { accessWord, kindIcon, kindWord } from '../inventory/relation-words.js';
import { itemHref } from '../tree/tree-html.js';
import { relationSentence } from './map-model.js';

/** @typedef {import('./map-model.js').MapSection} MapSection */
/** @typedef {import('./map-model.js').MapChild} MapChild */
/** @typedef {import('./map-model.js').BaseLink} BaseLink */

/** A section shows this many children before "Show all": fewer on a phone, where each card is a full row. */
export const SHOW_LIMIT = 12;
export const PHONE_SHOW_LIMIT = 6;

/** The limit for the screen now. */
const showLimit = () => (window.matchMedia('(max-width: 700px)').matches ? PHONE_SHOW_LIMIT : SHOW_LIMIT);

/** "24 components", "1 pipe". */
export const kindWords = (kind, count) => `${count} ${(count === 1 ? kindNames(kind).one : kindNames(kind).many).toLowerCase()}`;

/** The meta line of a node: the package, or "Kind · Public". */
const metaOf = (node) => (node.isExternal ? node.package || 'Package' : `${kindWord(node.kind)} · ${accessWord(node)}`);

/** A long class name may break between its words ("Checkbox|Input|With|Reason"), not inside one. */
export const breakableName = (name) => esc(name).replace(/([a-z0-9])([A-Z])/g, '$1<wbr>$2');

/** A name: a link to the item view, or plain text for a package class. */
const nameHtml = (node) => (node.isExternal ? `<span class="map-name">${breakableName(node.name)}</span>` : `<a class="map-name" href="${itemHref(node.id)}">${breakableName(node.name)}</a>`);

/** "also implements Validator, FieldHistory" with links. */
function alsoHtml(also) {
  if (!also.length) return '';
  const groups = ['extends', 'implements'].map((type) => also.filter((link) => link.type === type)).filter((links) => links.length);
  const parts = groups.map((links) => `${links[0].type === 'extends' ? 'extends' : 'implements'} ${links.map((link) => nameHtml(link.node)).join(', ')}`);
  return `<span class="map-also">Also ${parts.join('; ')}</span>`;
}

/** One child card. A child that is a base too has a link to its own section. */
function childHtml(child, baseIds) {
  const jump = baseIds.has(child.id) ? `<button type="button" class="text-btn map-jump" data-map-jump="${esc(child.id)}">Its family</button>` : '';
  return `<li class="map-child"><span class="ms map-icon" aria-hidden="true">${kindIcon(child.node.kind)}</span>
    <span class="map-child-main"><span class="map-child-line">${nameHtml(child.node)}${jump}</span>
    <span class="map-meta">${esc(metaOf(child.node))}</span>${alsoHtml(child.also)}</span></li>`;
}

/** The children of one kind of link, with their rail. */
function childGroupHtml(section, children, type, options) {
  const isOpen = options.open.has(section.id);
  const shown = isOpen ? children : children.slice(0, showLimit());
  const label = options.isMixed ? `<p class="map-group-label">${type === 'extends' ? 'Extended by' : 'Implemented by'}</p>` : '';
  const more = children.length > shown.length
    ? `<button type="button" class="btn map-more" data-map-more="${esc(section.id)}" aria-expanded="false">Show all ${children.length}</button>` : '';
  return `<div class="map-children is-${type}">${label}<svg class="map-rail-head" width="12" height="10" viewBox="0 0 12 10" aria-hidden="true"><path d="M6 1 L11 9 L1 9 Z"></path></svg>
    <ul class="map-grid" aria-label="${esc(`${type === 'extends' ? 'Extended by' : 'Implemented by'} ${section.node.name}`)}">${shown.map((child) => childHtml(child, options.baseIds)).join('')}</ul>${more}</div>`;
}

/** The parents of a base, as a quiet line ("Extends RetryOptions"). */
function parentsHtml(section) {
  if (!section.parents.length) return '';
  return `<p class="map-parents">${section.parents.map((link) => `${link.type === 'extends' ? 'Extends' : 'Implements'} ${nameHtml(link.node)}`).join(' · ')}</p>`;
}

/**
 * One base section and its nested sections.
 *
 * @param {MapSection} section
 * @param {{ depth: number, open: Set<string>, baseIds: Set<string> }} options
 * @returns {string}
 */
export function sectionHtml(section, options) {
  const types = ['extends', 'implements'].filter((type) => section.children.some((child) => child.type === type));
  const groups = types.map((type) => childGroupHtml(section, section.children.filter((child) => child.type === type), type, { ...options, isMixed: types.length > 1 })).join('');
  const heading = options.depth ? 'h3' : 'h2';
  const external = section.node.isExternal ? ' is-external' : '';
  const nested = section.nested.map((inner) => sectionHtml(inner, { ...options, depth: options.depth + 1 })).join('');
  return `<section class="map-section${options.depth ? ' is-nested' : ' card'}" data-base-id="${esc(section.id)}" tabindex="-1" aria-label="${esc(section.node.name)}">
    <div class="map-base${external}"><span class="ms map-icon" aria-hidden="true">${kindIcon(section.node.isExternal ? 'external' : section.node.kind)}</span>
      <div class="map-base-main"><${heading} class="map-base-name">${nameHtml(section.node)}<span class="map-meta">${esc(metaOf(section.node))}</span></${heading}>
      <p class="map-sentence">${esc(relationSentence(section.children, kindWords))}</p>${parentsHtml(section)}</div></div>
    ${groups}${nested ? `<div class="map-nested">${nested}</div>` : ''}</section>`;
}
