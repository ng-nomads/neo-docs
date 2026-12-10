/*
 * Sample sets: named sets of input values. The first set is the start state of the stage.
 * A required input with no value in a set gets a default from the config `samples` (by type), or
 * the render sample of its type (types/type-sample.cjs), so the component renders without an error.
 * The docs file `args`, over the story args, are start values for every set (a set's own value wins).
 */
const BUILT_IN_DEFAULTS = { string: 'Sample text', number: 1, boolean: false };

/** The sample value for a required input, or undefined when no value fits. */
function defaultFor(input, defaults) {
  if (input.widget === 'text') return defaults.string;
  if (input.widget === 'number') return defaults.number;
  if (input.widget === 'switch') return defaults.boolean;
  if (input.widget === 'segmented' || input.widget === 'select') return input.options[0];
  return input.sample;
}

function checkSample(className, setName, values, known, gaps) {
  Object.entries(values).forEach(([name, value]) => {
    const input = known.get(name);
    if (!input) gaps.push(`${className}: sample "${setName}" sets "${name}", which is not an input or doc arg`);
    else if (input.options && !input.options.includes(value)) gaps.push(`${className}: sample "${setName}" sets ${name} to ${JSON.stringify(value)}, which is not one of its options`);
  });
}

/** `known` is a Map of name -> input (real inputs and doc args). `storyArgs` come under the docs file args. */
function buildSamples({ className, sidecar, storyArgs = {}, known, requiredInputs, config, gaps }) {
  const defaults = { ...BUILT_IN_DEFAULTS, ...(config.samples || {}) };
  const sets = {};
  Object.entries((sidecar && sidecar.samples) || {}).forEach(([setName, values]) => {
    checkSample(className, setName, values, known, gaps);
    sets[setName] = { ...values };
  });
  const sidecarArgs = (sidecar && sidecar.args) || {};
  if (Object.keys(sidecarArgs).length) checkSample(className, 'args', sidecarArgs, known, gaps);
  const args = { ...storyArgs, ...sidecarArgs };
  const isGenerated = !Object.keys(sets).length;
  if (isGenerated) sets.Default = {};
  Object.keys(sets).forEach((setName) => { sets[setName] = { ...args, ...sets[setName] }; });
  Object.values(sets).forEach((values) => {
    requiredInputs.forEach((input) => {
      const value = values[input.name] === undefined ? defaultFor(input, defaults) : undefined;
      if (value !== undefined) values[input.name] = value;
    });
  });
  return isGenerated && !Object.keys(sets.Default).length ? {} : sets;
}

module.exports = { buildSamples, BUILT_IN_DEFAULTS };
