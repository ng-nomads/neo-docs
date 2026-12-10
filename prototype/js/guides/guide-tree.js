// @ts-check
/*
 * The guide groups as a short tree for the Guides menu and the guides index: the top groups, and
 * under each one its sub-groups of the first level. Deeper folders join their first-level
 * sub-group (all "Docs/ADR/<topic>" folders are one "ADR" group). A sub-group with one guide gets
 * no node of its own: its guide joins the list of the top group. No DOM.
 */
import { guideOf, topGroups } from './guide-model.js';

/** @typedef {import('./guide-load.js').Guide} Guide */
/** @typedef {import('./guide-load.js').GuideIndex} GuideIndex */
/**
 * key: the path as "Docs/ADR"; own: the guides of the node with no sub-group heading
 * (a top group: its own guides and the guides of its one-guide sub-groups); slugs: all its guides.
 *
 * @typedef {{ key: string, label: string, path: string[], depth: 0 | 1, own: string[], slugs: string[] }} GuideNode
 */

const TREES = new WeakMap();

/**
 * The first-level sub-groups of a top group, in site order, with deeper folders joined.
 *
 * @param {{ path: string[], slugs: string[] }[]} groups
 * @returns {Map<string, string[]>}
 */
function firstLevel(groups) {
  /** @type {Map<string, string[]>} */
  const subs = new Map();
  groups.filter((group) => group.path.length > 1).forEach((group) => {
    subs.set(group.path[1], [...(subs.get(group.path[1]) || []), ...group.slugs]);
  });
  return subs;
}

/**
 * The tree as a flat list in site order: each top group, then its sub-groups.
 *
 * @param {GuideIndex} index
 * @returns {GuideNode[]}
 */
export function guideTree(index) {
  if (TREES.has(index)) return TREES.get(index);
  /** @type {GuideNode[]} */
  const nodes = [];
  topGroups(index).forEach((top) => {
    const own = top.groups.filter((group) => group.path.length === 1).flatMap((group) => group.slugs);
    /** @type {GuideNode[]} */
    const children = [];
    firstLevel(top.groups).forEach((slugs, label) => {
      if (slugs.length === 1) own.push(...slugs);
      else children.push({ key: `${top.label}/${label}`, label, path: [top.label, label], depth: 1, own: slugs, slugs });
    });
    nodes.push({ key: top.label, label: top.label, path: [top.label], depth: 0, own, slugs: [...own, ...children.flatMap((child) => child.slugs)] });
    nodes.push(...children);
  });
  TREES.set(index, nodes);
  return nodes;
}

/**
 * The node of a key, or undefined.
 *
 * @param {GuideIndex} index
 * @param {string} key
 * @returns {GuideNode | undefined}
 */
export const nodeOf = (index, key) => guideTree(index).find((node) => node.key === key);

/**
 * The sub-groups of a top group.
 *
 * @param {GuideIndex} index
 * @param {string} topKey
 * @returns {GuideNode[]}
 */
export const childrenOf = (index, topKey) => guideTree(index).filter((node) => node.depth === 1 && node.path[0] === topKey);

/**
 * The smallest node that holds a guide: its sub-group, else its top group.
 *
 * @param {GuideIndex} index
 * @param {Guide} guide
 * @returns {GuideNode | undefined}
 */
export function nodeOfGuide(index, guide) {
  const nodes = guideTree(index).filter((node) => node.path[0] === guide.group[0]);
  return nodes.find((node) => node.depth === 1 && node.slugs.includes(guide.slug)) || nodes[0];
}

/**
 * The folder of a guide under a node, as one line ("Input Link Architecture"), or ''.
 *
 * @param {GuideNode} node
 * @param {Guide} guide
 * @returns {string}
 */
export const folderUnder = (node, guide) => guide.group.slice(node.depth + 1).join(' › ');

/**
 * The guides of a list of slugs (a missing slug is left out).
 *
 * @param {GuideIndex} index
 * @param {string[]} slugs
 * @returns {Guide[]}
 */
export const guidesOf = (index, slugs) => /** @type {Guide[]} */ (slugs.map((slug) => guideOf(index, slug)).filter(Boolean));

/**
 * The node a menu opens at: the node of the open guide, else the first node.
 *
 * @param {GuideIndex} index
 * @param {string} openSlug
 * @returns {string}
 */
export function startKey(index, openSlug) {
  const guide = guideOf(index, openSlug);
  const node = guide ? nodeOfGuide(index, guide) : guideTree(index)[0];
  return node ? node.key : '';
}

/**
 * The quiet second line of a guide row: its folder under the node, else its summary when it says
 * something (4 words or more, not a lead-in that ends in ":"), else its file.
 *
 * @param {GuideNode} node
 * @param {Guide} guide
 * @returns {string}
 */
export function rowNote(node, guide) {
  const folder = folderUnder(node, guide);
  if (folder) return folder;
  const summary = (guide.summary || '').trim();
  return summary && !summary.endsWith(':') && summary.split(/\s+/).length >= 4 ? summary : guide.file;
}

/**
 * The first `limit` slugs of a node; when the open guide is after them, it takes the last place.
 *
 * @param {GuideNode} node
 * @param {number} limit
 * @param {string} openSlug
 * @returns {string[]}
 */
export function firstSlugs(node, limit, openSlug) {
  const first = node.slugs.slice(0, limit);
  if (!openSlug || first.includes(openSlug) || !node.slugs.includes(openSlug)) return first;
  return [...first.slice(0, limit - 1), openSlug];
}
