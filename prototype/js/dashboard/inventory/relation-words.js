// @ts-check
/*
 * Plain words for the inventory: the edge types ("uses in template", "injects") and the kinds
 * (a small icon and a name per kind). The tree, the lists and the item view read them from here,
 * so one relation has one name in every view.
 */
import { kindNames } from '../../core/entry-kinds.js';
import { libraryTitle } from '../../core/site-scope.js';

/**
 * The access word of a node: "Public" or "Internal"; for a node of another library (docs/MULTI-LIBRARY.md
 * 7.4) the title of that library.
 *
 * @param {{ isPublic: boolean, library?: string }} node
 * @returns {string}
 */
export const accessWord = (node) => (node.library ? libraryTitle(node.library) : node.isPublic ? 'Public' : 'Internal');

/** The edge types, in the order the tree shows them, with their plain words. */
/** @type {[string, string][]} */
const EDGE_WORDS = [
  ['extends', 'extends'],
  ['implements', 'implements'],
  ['uses-in-template', 'uses in template'],
  ['host-directive', 'host directive'],
  ['imports', 'imports'],
  ['content-query', 'content query'],
  ['view-query', 'view query'],
  ['injects', 'injects'],
  ['provides', 'provides'],
  ['input-type', 'input type'],
  ['output-type', 'output type'],
  ['member-type', 'member type'],
  ['param-type', 'parameter type'],
  ['return-type', 'return type'],
  ['type-reference', 'type reference'],
];

const WORDS = new Map(EDGE_WORDS);
const ORDER = new Map(EDGE_WORDS.map(([type], index) => [type, index]));

/** A small Material Symbols icon per kind. A kind that is not here gets the class icon. */
const KIND_ICONS = {
  component: 'widgets',
  directive: 'code',
  pipe: 'filter_alt',
  module: 'inventory_2',
  service: 'settings',
  token: 'key',
  guard: 'shield',
  resolver: 'alt_route',
  interceptor: 'swap_horiz',
  interface: 'data_object',
  type: 'text_fields',
  enum: 'format_list_numbered',
  class: 'category',
  function: 'functions',
  constant: 'tag',
  external: 'deployed_code',
};

/**
 * The plain words of an edge type: "uses-in-template" -> "uses in template".
 *
 * @param {string} type
 * @returns {string}
 */
export const edgeWords = (type) => WORDS.get(type) || type.replace(/-/g, ' ');

/**
 * The place of an edge type in the tree order. An unknown type comes last.
 *
 * @param {string} type
 * @returns {number}
 */
export const edgeRank = (type) => (ORDER.has(type) ? ORDER.get(type) : EDGE_WORDS.length);

/**
 * The icon name of a kind.
 *
 * @param {string} kind
 * @returns {string}
 */
export const kindIcon = (kind) => KIND_ICONS[kind] || KIND_ICONS.class;

/**
 * The name of a kind, for one: "Interface"; for an external node: "Package class".
 *
 * @param {string} kind
 * @returns {string}
 */
export const kindWord = (kind) => (kind === 'external' ? 'Package class' : kindNames(kind).one);

/**
 * The relation line of a tree node: "input type: error, serverAlert · imports".
 * Private member names lose their "#".
 *
 * @param {{ types: string[], vias: Record<string, string[]> }} relation
 * @returns {string}
 */
export function relationLine(relation) {
  return relation.types.map((type) => {
    const vias = (relation.vias[type] || []).map((via) => via.replace(/^#/, ''));
    return vias.length ? `${edgeWords(type)}: ${vias.join(', ')}` : edgeWords(type);
  }).join(' · ');
}
