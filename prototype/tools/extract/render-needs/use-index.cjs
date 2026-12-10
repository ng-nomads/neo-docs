/*
 * Word indexes for the template and code links of link-parents.cjs. Without them each entry is
 * tested against every component: 1 700 entries x 1 000 components on a library 10 times the trial.
 * With them an entry is tested only against the components whose text has the words that a match
 * needs. The test itself does not change, so the links are the same.
 * Why the words are enough: a selector pattern (selector-parts.cjs) matches `<tag` and each
 * attribute name between characters that are not in [\w.-], so each is one whole word of the
 * template. "\bName\b" in the class text is one whole \w word of the text when the name is \w only.
 */
const TEMPLATE_WORD = /[\w.-]+/g;
const CODE_WORD = /\w+/g;

/** Word -> the components (in order) whose text has the word. */
function indexWords(components, textOf, pattern) {
  const index = new Map();
  components.forEach((component) => {
    for (const word of new Set(String(textOf(component) || '').match(pattern) || [])) {
      if (!index.has(word)) index.set(word, []);
      index.get(word).push(component);
    }
  });
  return index;
}

/** @param components the components that can be a parent (with `linkFacts.template` and `linkFacts.bodyText`) */
function createUseIndex(components) {
  const order = new Map(components.map((component, at) => [component, at]));
  const templateIndex = indexWords(components, (component) => component.linkFacts.template, TEMPLATE_WORD);
  const codeIndex = indexWords(components, (component) => component.linkFacts.bodyText, CODE_WORD);
  const templateWords = new Map(components.map((component) => [component, new Set(String(component.linkFacts.template || '').match(TEMPLATE_WORD) || [])]));

  /** The components whose template has every word of one selector part. */
  function withEveryWord(words) {
    const lists = words.map((word) => templateIndex.get(word) || []);
    const shortest = lists.reduce((best, list) => (list.length < best.length ? list : best));
    return shortest.filter((component) => words.every((word) => templateWords.get(component).has(word)));
  }

  /**
   * The components to test for a child, in their first order.
   * @param patterns the selectorPatterns of the child (each with `tokens`: its tag and attribute names)
   * @param className the class name of the child
   */
  function candidates(patterns, className) {
    const found = new Set(patterns.flatMap((part) => withEveryWord(part.tokens)));
    const named = /^\w+$/.test(className) ? codeIndex.get(className) || [] : components;
    named.forEach((component) => found.add(component));
    return [...found].sort((first, second) => order.get(first) - order.get(second));
  }

  /** True when the class text of the component names the class ("\bName\b"). */
  function isNamed(component, className) {
    if (/^\w+$/.test(className)) return (codeIndex.get(className) || []).includes(component);
    return new RegExp(`\\b${className}\\b`).test(component.linkFacts.bodyText);
  }

  return { candidates, isNamed };
}

module.exports = { createUseIndex };
