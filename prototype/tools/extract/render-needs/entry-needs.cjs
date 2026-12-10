/*
 * What one entry needs to render on its own, added to the entry:
 *   - `needsTemplate`: true for a structural directive (it injects TemplateRef);
 *   - `injectedData`: tokens from a package with a sample value, for example the dialog data that a
 *     dialog component reads with `inject<DialogData>(MAT_DIALOG_DATA)`. The preview provides the
 *     sample when the render fails without it;
 *   - temporary facts for link-parents.cjs (`linkFacts`: template, injected class names, source text).
 */
const { readInjections } = require('./read-injections.cjs');
const { sampleFromReads } = require('../types/template-sample.cjs');

const OPEN_TYPE = /^(any|unknown)$/;

/** The sample of injected data: from its type, else from the template reads of its property. */
function sampleOfToken(tools, token, template) {
  const { checker, sampler, docsConfig } = tools;
  const type = checker.getTypeFromTypeNode(token.typeNode);
  const sample = sampler.sampleOf(type, token.property);
  if (sample !== undefined) return sample;
  if (!OPEN_TYPE.test(token.typeNode.getText())) return undefined;
  return sampleFromReads(template || '', token.property, new Map(), { string: 'Sample text', number: 1, ...(docsConfig.samples || {}) });
}

/** The class text without its import lines: another class that names this class uses it. */
function bodyTextOf(classNode) {
  return classNode.getSourceFile().text.split('\n').filter((line) => !/^\s*(import|export \* from)\b/.test(line)).join('\n');
}

/**
 * @param tools     { typescript, checker, sampler, docsConfig }
 * @param entry     the finished entry
 * @param classNode the class declaration
 * @param template  the component template text ('' for a directive)
 */
function addEntryNeeds(tools, entry, classNode, template) {
  const injections = readInjections(tools, classNode);
  entry.needsTemplate = injections.needsTemplate;
  const injectedData = injections.tokens
    .map((token) => ({ token: token.name, from: token.from, sample: sampleOfToken(tools, token, template) }))
    .filter((token) => token.sample !== undefined);
  if (injectedData.length) entry.injectedData = injectedData;
  Object.defineProperty(entry, 'linkFacts', {
    value: { template, injects: injections.classNames, bodyText: bodyTextOf(classNode) },
    enumerable: false,
  });
}

module.exports = { addEntryNeeds };
