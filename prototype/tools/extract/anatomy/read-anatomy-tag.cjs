/*
 * Reads the `@anatomy` JSDoc tag of an input.
 *   @anatomy Name the field
 *   @anatomy Name the field | order=2
 * The tag is read from the property symbol, so it works for signal inputs, `model()`, decorator
 * inputs (on the property or on a setter), inputs listed in `inputs: []`, and inherited inputs.
 */

/** Parses the text after `@anatomy`. Returns `{ title, order, problems }`, or null when there is no title. */
function parseAnatomyText(text) {
  const [titlePart, ...optionParts] = text.split('|');
  const title = titlePart.trim().replace(/\s+/g, ' ');
  const problems = [];
  let order;
  for (const part of optionParts) {
    const [key, value] = part.split('=').map((piece) => piece.trim());
    if (key === 'order' && /^[1-9]\d*$/.test(value || '')) order = Number(value);
    else problems.push(`unknown option "${part.trim()}" (use "order=<number>")`);
  }
  return title ? { title, order, problems } : null;
}

/** The parsed `@anatomy` tag of `property` on `instanceType`, or null. */
function readAnatomyTag(tools, instanceType, property) {
  const { typescript, checker } = tools;
  const symbol = instanceType.getProperty(property);
  const tag = symbol && symbol.getJsDocTags(checker).find((candidate) => candidate.name === 'anatomy');
  if (!tag) return null;
  const text = typescript.displayPartsToString(tag.text || []).split('\n')[0];
  return parseAnatomyText(text) || { title: '', order: undefined, problems: ['the tag has no section title'] };
}

module.exports = { parseAnatomyText, readAnatomyTag };
