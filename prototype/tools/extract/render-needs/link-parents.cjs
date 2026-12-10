/*
 * Links each entry to the components it is a part of (`entry.parents`), strongest link first:
 *   query     the parent has a content query for it (contentChildren, @ContentChild);
 *   inject    it injects the parent component (it must sit inside it);
 *   template  the parent's own template uses its selector;
 *   code      the parent's class names it (for example a header component given to a calendar).
 * Then each entry that needs a host gets `parentHost` (host-template.cjs). Uses the temporary
 * `linkFacts` of entry-needs.cjs. At most MAX_PARENTS links, sorted, so the output is stable.
 */
const { usesSelector, selectorPatterns } = require('./selector-parts.cjs');
const { createUseIndex } = require('./use-index.cjs');
const { buildParentHost } = require('./host-template.cjs');

const MAX_PARENTS = 4;
const RANK = { query: 0, inject: 1, template: 2, code: 3 };

function addParent(found, child, parent, via) {
  if (parent === child) return;
  const list = found.get(child) || [];
  if (list.some((link) => link.id === parent.id)) return;
  list.push({ id: parent.id, via });
  found.set(child, list);
}

function linkByQuery(entries, byId, found) {
  entries.forEach((parent) => parent.contentQueries.forEach((query) => {
    const child = query.entityId && byId.get(query.entityId);
    if (child) addParent(found, child, parent, 'query');
  }));
}

function linkByInjection(entries, byClass, found) {
  entries.forEach((child) => ((child.linkFacts && child.linkFacts.injects) || []).forEach((name) => {
    const parent = byClass.get(name);
    if (parent && parent.kind === 'component') addParent(found, child, parent, 'inject');
  }));
}

/**
 * Template and code links. Only components can be a parent. A child is tested only against the
 * components that have the words a link needs (use-index.cjs), in the same order as before.
 */
function linkByUse(entries, found) {
  const components = entries.filter((entry) => entry.kind === 'component' && entry.linkFacts);
  const index = createUseIndex(components);
  entries.forEach((child) => {
    const patterns = selectorPatterns(child.selector);
    index.candidates(patterns, child.className).forEach((parent) => {
      if (parent.path === child.path) return;
      if (usesSelector(parent.linkFacts.template, patterns)) addParent(found, child, parent, 'template');
      else if (index.isNamed(parent, child.className)) addParent(found, child, parent, 'code');
    });
  });
}

function linkParents(entries) {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const byClass = new Map(entries.map((entry) => [entry.className, entry]));
  const found = new Map();
  linkByQuery(entries, byId, found);
  linkByInjection(entries, byClass, found);
  linkByUse(entries, found);
  found.forEach((list, child) => {
    child.parents = list.sort((a, b) => RANK[a.via] - RANK[b.via] || a.id.localeCompare(b.id)).slice(0, MAX_PARENTS);
  });
  entries.forEach((entry) => {
    const host = buildParentHost(entry, byId);
    if (host) entry.parentHost = host;
  });
}

module.exports = { linkParents };
