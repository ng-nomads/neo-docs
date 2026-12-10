/*
 * Simple reads of an Angular selector: `acme-tab-item`, `[acmeStepLabel]`, `ng-template[acmeOverlayRow]`,
 * `mat-calendar[acmeWeekNumberColumn]`, lists with commas. `:not(...)` parts are ignored.
 * Also finds if a template uses a selector (an element with that tag and those attributes).
 */

/** "a-b, [x]" -> [{ tag: 'a-b', attributes: [] }, { tag: null, attributes: ['x'] }]. */
function parseSelector(selector) {
  return String(selector || '').split(',').map((part) => part.replace(/:not\([^)]*\)/g, '').trim()).filter(Boolean).map((part) => {
    const tag = (part.match(/^[a-zA-Z][\w-]*/) || [null])[0];
    const attributes = [...part.matchAll(/\[([\w.-]+)(?:[~|^$*]?=[^\]]*)?\]/g)].map((match) => match[1]);
    return { tag, attributes };
  });
}

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A pattern for one simple selector: the tag, then each attribute as plain, bound (`[x]`) or structural (`*x`). */
function patternOf(part) {
  const tag = part.tag ? escapeRegex(part.tag) : '[a-zA-Z][\\w-]*';
  const attributes = part.attributes.map((name) => `(?=[^>]*?[\\s\\[*(]${escapeRegex(name)}(?=[\\s\\]=)/>]))`).join('');
  return new RegExp(`<${tag}(?=[\\s/>])${attributes}`);
}

/**
 * The patterns of a selector, made once: test them with `usesSelector(template, patterns)`.
 * `words` are texts that a match must contain (`<tag` and each attribute name): a quick test first.
 * `tokens` are the same as whole words (the tag and the attribute names), for use-index.cjs.
 */
const selectorPatterns = (selector) => parseSelector(selector).filter((part) => part.tag || part.attributes.length)
  .map((part) => ({ pattern: patternOf(part), words: [...(part.tag ? [`<${part.tag}`] : []), ...part.attributes], tokens: [...(part.tag ? [part.tag] : []), ...part.attributes] }));

/** True when the template has an element that the selector (a string, or its selectorPatterns) matches. */
function usesSelector(template, selector) {
  if (!template) return false;
  const patterns = typeof selector === 'string' ? selectorPatterns(selector) : selector;
  return patterns.some(({ pattern, words }) => words.every((word) => template.includes(word)) && pattern.test(template));
}

/** True for a structural directive: it goes on an `<ng-template>`. */
function isStructural(entry) {
  return !!entry.needsTemplate || parseSelector(entry.selector).some((part) => part.tag === 'ng-template');
}

module.exports = { parseSelector, usesSelector, selectorPatterns, isStructural };
