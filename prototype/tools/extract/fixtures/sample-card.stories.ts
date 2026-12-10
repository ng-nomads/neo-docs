/* Test fixture: a story file that the stories importer reads statically. Not part of the library. */
const ROWS = [{ id: 'a', title: 'Alpha', count: 2, tone: 'calm', owner: { name: 'Ada' } }];

const meta = {
  component: SampleCardComponent,
  args: { labelKey: 'name' },
};
export default meta;

export const Other = { args: { countKey: 'other' } };

export const Playground = {
  args: { rows: ROWS, size: 'huge', unknownArg: 1, countKey: 'total', labelKey: 7, service: new SampleService() },
  render: () => ({ template: `<fixture-sample-card>Hello</fixture-sample-card>` }),
};
