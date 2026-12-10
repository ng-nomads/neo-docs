/*
 * Builds `entry.anatomy` for one component:
 *   { sections: [{ title, inputs, part?, side?, note? }], slots, parts, docArgs, samples, source }
 * `parts` (part name -> CSS selector) comes from the docs file or the examples front-matter;
 * `formValue` (the value of the form control on the stage and in the variant grid) from the docs file.
 * Also adds `widget` to every input and removes the temporary `anatomyTag`.
 */
const { chooseWidget } = require('./choose-widget.cjs');
const { makeSlots, makeDocArgs } = require('./doc-args.cjs');
const { buildSections } = require('./build-sections.cjs');
const { buildSamples } = require('./build-samples.cjs');

/** `story`: { args, content, story } from stories/read-story-args.cjs, or null. */
function buildAnatomy({ className, inputs, sidecar, story = null, config, gaps }) {
  inputs.forEach((input) => { input.widget = chooseWidget(input); });
  const slots = sidecar ? makeSlots(sidecar) : [];
  const docArgs = makeDocArgs(slots);
  const docArgNames = new Set(docArgs.map((arg) => arg.name));
  const known = new Map([...inputs, ...docArgs].map((item) => [item.name, item]));
  const { sections, source } = buildSections({ className, inputs, sidecar, docArgNames, known, gaps });
  const requiredInputs = inputs.filter((input) => input.required);
  const storyArgs = story ? story.args : {};
  const samples = buildSamples({ className, sidecar, storyArgs, known, requiredInputs, config, gaps });
  inputs.forEach((input) => { delete input.anatomyTag; });
  const formValue = sidecar ? sidecar.formValue : undefined;
  const anatomy = { sections, slots, parts: (sidecar && sidecar.parts) || {}, formValue, docArgs, samples, source };
  if (story && Object.keys(storyArgs).length) anatomy.samplesFrom = `story ${story.story}`;
  const firstSet = Object.keys(samples)[0];
  if (story && story.content && firstSet && !(sidecar && sidecar.content)) anatomy.sampleContent = { [firstSet]: story.content };
  return anatomy;
}

module.exports = { buildAnatomy };
