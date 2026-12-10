/*
 * Links the built examples to the library entries:
 *   entry.examples        ids of the examples in the component's own examples file;
 *   entry.usedInExamples  ids of the other examples (patterns and other components) that use it;
 *   entry.anatomy.sampleContent  sample name -> plain-text content of that example;
 *   entry.anatomy.samples sample sets seeded from the component's own examples (they replace the
 *                         `samples` of a *.docs.json file; with no seedable example, that stays);
 *   entry.variants        the axes of the variant grid.
 * Also returns the pattern pages: [{ id, title, group, file, examples }].
 */
const { buildSamples } = require('../../anatomy/build-samples.cjs');
const { seedSample } = require('./seed-samples.cjs');
const { chooseVariants } = require('./choose-variants.cjs');
const { slug } = require('./build-examples.cjs');

function linkUses(records, entriesById) {
  entriesById.forEach((entry) => { entry.examples = []; entry.usedInExamples = []; });
  records.forEach((record) => {
    if (record.owner.kind === 'component') entriesById.get(record.owner.entryId).examples.push(record.id);
    record.uses.filter((entryId) => entryId !== record.owner.entryId).forEach((entryId) => entriesById.get(entryId).usedInExamples.push(record.id));
  });
}

/** Seeds sample sets from the component's own examples. Returns { entryId -> { title -> values } }. */
function seedAll(tools, records, built, entriesById) {
  const seeded = new Map();
  records.filter((record) => record.owner.kind === 'component' && record.kind === 'inline').forEach((record) => {
    const result = built.get(record.id);
    const sample = seedSample(tools.compiler, tools.index, result.nodes, entriesById, result.members);
    if (!sample || sample.entryId !== record.owner.entryId) return;
    record.sample = { values: sample.values, skipped: sample.skipped, content: sample.content };
    seeded.set(sample.entryId, { ...(seeded.get(sample.entryId) || {}), [record.title]: sample.values });
    const entry = entriesById.get(sample.entryId);
    if (sample.content) entry.anatomy.sampleContent = { ...(entry.anatomy.sampleContent || {}), [record.title]: sample.content };
  });
  return seeded;
}

/** Puts the seeded sets on the entry, with sample values for required inputs, like the docs-file samples. */
function applySamples(entry, sets, config, gaps) {
  const known = new Map([...entry.inputs, ...entry.anatomy.docArgs].map((item) => [item.name, item]));
  const requiredInputs = entry.inputs.filter((input) => input.required);
  entry.anatomy.samples = buildSamples({ className: entry.className, sidecar: { samples: sets }, known, requiredInputs, config, gaps });
  entry.anatomy.samplesFrom = 'examples';
}

function buildPatterns(docFiles) {
  return docFiles.filter((doc) => doc.owner.kind === 'pattern' && doc.examples.length).map((doc) => ({
    id: slug(doc.name),
    title: doc.title,
    group: doc.owner.group,
    file: doc.label,
    examples: doc.examples.map((example) => example.id),
  }));
}

/**
 * @param tools  { compiler, index, sidecars, docsConfig }
 * Returns { patterns, problems }.
 */
function linkExamples(tools, { records, built, entries, docFiles }) {
  const entriesById = new Map(entries.map((entry) => [entry.id, entry]));
  const problems = [];
  linkUses(records, entriesById);
  const seeded = seedAll(tools, records, built, entriesById);
  seeded.forEach((sets, entryId) => applySamples(entriesById.get(entryId), sets, tools.docsConfig, []));
  entries.forEach((entry) => {
    const sidecar = tools.sidecars.get(entry.className);
    const doc = docFiles.find((item) => item.owner.kind === 'component' && item.owner.className === entry.className && item.frontMatter.variants);
    const warn = (message) => problems.push({ level: 'warning', file: doc ? doc.label : entry.path, line: 1, message: `${entry.className}: ${message}` });
    entry.variants = chooseVariants(entry, sidecar && sidecar.variants, warn);
  });
  return { patterns: buildPatterns(docFiles), problems };
}

module.exports = { linkExamples };
