// @ts-check
/*
 * Finds the library components and directives that the projected content uses (C7), for example
 * `<x-error>` -> XErrorDirective. A small selector matcher, so it also runs in Node.
 */

/** Tag name and attribute names of every element in an HTML fragment. */
import { LIB } from '../core/library-state.js';

function readContentElements(html) {
  const elements = [];
  const withoutComments = html.replace(/<!--[\s\S]*?-->/g, '');
  for (const match of withoutComments.matchAll(/<([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>/g)) {
    const attributes = [...match[2].matchAll(/([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)].map((part) => ({
      name: part[1].replace(/^[[(*]+|[\])]+$/g, ''),
      value: part[2] ?? part[3] ?? part[4] ?? '',
    }));
    elements.push({ tag: match[1].toLowerCase(), attributes });
  }
  return elements;
}

/** Parses one simple selector: `tag`, `[attr]`, `[attr=value]`, `tag[attr]`. Other forms do not match. */
function parseSimpleSelector(selector) {
  const match = selector.trim().match(/^([\w-]*)((?:\[[^\]]+\])*)$/);
  if (!match) return null;
  const attributes = [...match[2].matchAll(/\[([\w-]+)(?:=["']?([^\]"']*)["']?)?\]/g)].map((part) => ({ name: part[1], value: part[2] }));
  return { tag: match[1].toLowerCase(), attributes };
}

function matchesSelector(element, selectorText) {
  return selectorText.split(',').some((part) => {
    const selector = parseSimpleSelector(part);
    if (!selector || (!selector.tag && !selector.attributes.length)) return false;
    if (selector.tag && selector.tag !== element.tag) return false;
    return selector.attributes.every((wanted) => element.attributes.some((attribute) =>
      attribute.name === wanted.name && (wanted.value === undefined || attribute.value === wanted.value)));
  });
}

/**
 * Entries whose selector matches an element of the content, without the entry itself.
 *
 * @param {Entry} entry
 * @param {string} content The projected HTML.
 * @returns {Entry[]}
 */
export function findContentEntries(entry, content) {
  const elements = readContentElements(content);
  if (!elements.length) return [];
  return LIB.entries.filter((candidate) => candidate !== entry && elements.some((element) => matchesSelector(element, candidate.selector)));
}
