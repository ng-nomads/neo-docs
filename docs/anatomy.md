# How the anatomy works

The top of each component page is the anatomy. This guide tells you what the reader sees, where the notes come from, and how you make your own. Every rule here comes from the code of neo-docs.

Quick links: [the tag reference](ANATOMY-TAGS.md), [how to write examples](examples.md), [the live demo](https://neodocs.ngnomads.dev/demo/#/nn-button/overview).

## What the reader sees

![The anatomy of nn-button: the live button in the centre, four handwritten notes with controls, and an arrow from each note to the part it changes](images/anatomy-example.png)

- **The live component** is in the centre. It is your real component, built with your own Angular.
- **Notes** are around it. Each note has a handwritten title and the controls of its inputs. A switch, a set of buttons, a list, a number box or a text box: the type of the input decides the control.
- **An arrow** joins each note to the part of the component that the note changes.
- **A change in a control** changes the live component at once.
- **The foot of the stage** shows how many inputs the notes cover, for example "6 of 6 inputs shown". The link next to it opens the Playground with all inputs.

## Three cases

1. **Default: write nothing.** neo-docs makes the notes. You do not tag any input.
2. **Choose your own notes.** You pick the inputs and the titles. See [choose your own notes](#choose-your-own-notes).
3. **The rest.** Inputs that are not notes still have a place. See [where the rest goes](#where-the-rest-goes).

Tags are optional. A component with no tags still gets an anatomy.

## Default: automatic notes

With no tags, no `anatomy.notes` and no docs file, neo-docs picks the notes itself.

| Rule | What neo-docs does |
| --- | --- |
| Keep | Inputs that have a control: switch, select, buttons, number, text. |
| Skip | Deprecated inputs. Inputs that need a function, a class instance or an object. |
| Limit | At most **6** inputs. |
| Order | Required inputs first. Then switches and selects. Then numbers and text. Source order breaks a tie. |
| Group | Up to four notes, by name and type (below). |

| Note | Inputs that go in it |
| --- | --- |
| Set the content | A name with label, name, title, text, placeholder, value, help, hint or description |
| Set the state | A switch, or a name with disabled, readonly, loading, checked, selected or active |
| Pick the style | A select or a set of buttons, for example a union of short words such as `'filled'` or `'outlined'` |
| Set the options | Everything else |

The foot of the stage says "Notes picked automatically. Add `@anatomy` tags to choose them". Treat this as a start.

## Choose your own notes

There are three ways. The first one that exists wins.

1. `@anatomy <title>` tags on inputs in your source (`anatomy.source` is `tags` in `library.json`).
2. The `anatomy.notes` map in the front matter of the component's `*.examples.md` (`examples`).
3. The `anatomy` map of a docs file, `*.docs.json` (`sidecar`).
4. Otherwise: automatic notes (`auto`).

Precedence: tags, then examples front matter, then docs file, then automatic. A lower source that neo-docs ignores adds a warning to `gaps`.

### Group the inputs: the title is the group

- The same title makes one note. A different title makes a separate note.
- Notes are in the order in which their titles first appear. Inherited inputs come first.
- Add `| order=1` after the title to move a note to that position: `@anatomy Set the state | order=1`. Another option name adds a warning to `gaps`.
- A note lists its inputs in source order.
- Write the title with a verb and 2 to 5 words, for example "Name the field".

```ts
/**
 * The look of the button.
 * @anatomy Pick a style
 */
readonly variant = input<ButtonVariant>('filled');
/**
 * The size of the button.
 * @anatomy Pick a style
 */
readonly size = input<ButtonSize>('medium');
/**
 * Stops clicks and dims the button.
 * @anatomy Pause the button
 */
readonly disabled = input(false);
```

`variant` and `size` share the note "Pick a style". `disabled` has its own note, "Pause the button".

The tag works on `input()`, `input.required()`, `model()`, `@Input()` on a property, `@Input()` on a setter, and on the property of a name in `inputs: []`. An inherited input keeps its tag. The tag reads only the first line of its text.

### The same notes, in the examples file

Put an `anatomy.notes` map in the front matter of the `*.examples.md` file. The key is the title. The value is a list of input names.

```md
---
anatomy:
  notes:
    Pick a style: [variant, size]
    Pause the button: [disabled]
---
```

### The same notes, in a docs file

A docs file is a JSON file, one per component, named `*.docs.json`. Set where they are with the config key `docs.sidecars`:

```json
{ "docs": { "sidecars": "src/**/*.docs.json" } }
```

The key `sidecars` (a folder) also works. The only supported form is `*.docs.json`. A `*.docs.ts` file is not read.

```json
{
  "component": "TextFieldComponent",
  "sections": {
    "Name the field": { "part": "label", "side": "left" },
    "Pause editing": { "part": "field", "side": "right", "note": "Needs the field part" }
  }
}
```

The keys of a docs file are `component` (required), `sections`, `slots`, `samples`, `args`, `anatomy`, `content`, `formValue` and `variants`. [ANATOMY-TAGS.md](ANATOMY-TAGS.md) describes `sections`, `slots`, `samples` and `anatomy` in full. The `sections` map (part, side, note) works with all sources.

### All or nothing

When a component has any tag (or a notes map), automatic notes are off for that component. Only the chosen inputs are notes. Inputs with no tag are not on the stage. Use the Playground to edit them.

Worked example: a component has 9 inputs and you tag 2.

- The anatomy shows those 2 inputs. They make 1 note if the titles are the same, or 2 notes if the titles are different.
- The foot says "2 of 9 inputs shown". The link "Edit all 9 inputs in Playground" opens the Playground with all 9.
- A tagged input that the reader cannot edit (a function, an object, a class instance, a `TemplateRef`) is never shown. `npx neo-docs check` reports it.

## Where the rest goes

- **Every input** is in the API table and in the Playground. Each input gets a control there, tagged or not.
- **Outputs** are never notes. They are in the API table and in the Events tab of the Playground.

## Where the arrow points

Each note has a `part`: the name of the part of the component that its arrow points to.

- A note with no `part` gets a guess from the name of its first input: a name with `icon` aims at `icon`; a name that starts with label, title, name, text, subtitle, heading, header, placeholder, caption or hint aims at `label` or `button`; a boolean named disabled, readonly, required, checked or selected aims at `input`, `choice` or `button`. All guesses end at `root`, the box of the whole component.
- A note can name more than one part, separated by a space: `"part": "label field"`. The arrow goes to the first one that is on screen. If none is on screen, it goes to `root`.
- neo-docs finds these parts in every component with no setup: `label`, `input`, `icon`, `hint`, `error`, `button`, `choice` and `list`. It finds them by tag, role and ARIA attribute (for example `input` is `input`, `textarea`, `select` and elements with a textbox, combobox, spinbutton or slider role).
- Use the part `root` for the whole component.

### Point an arrow at an inner part

When the built-in parts are not enough, give a part a name and a CSS selector. Put the selector in the front-matter of the component's `*.examples.md` file:

```md
---
anatomy:
  parts:
    field: input
    help: .hint
---
```

Then name the part in the `sections` map of the docs file: `"Pause editing": { "part": "field" }`. A name that you set here wins over a built-in part with the same name. A docs file can also hold the `parts` map in its `anatomy` key. The front-matter wins over the docs file.

You need the docs file for `part`. A tag has no `part` option, and the front-matter does not set sections.

## Samples, required inputs and content

- **Samples.** The stage has a Sample picker when there is more than one set of values. The first set is the start state. neo-docs makes the sets from your examples: a static attribute (`label="Email"`), a bound literal (`[count]="3"`) and a bound member that the `ts example` block sets, on the one root component of an example. The title of the example is the name of the set. Other bindings are skipped. A docs file `samples` key is used only when no example gives a set.
- **Required inputs.** A required input that a set does not fill gets a default by type: `"Sample text"` for text, `1` for a number, `false` for a switch, the first option for a select. Change these in the config key `samples`, for example `"samples": { "string": "Sample text", "number": 1, "boolean": false }`. Other types get a generated sample.
- **Stories.** When a `*.stories.ts` file with a `component:` meta is next to the component, neo-docs reads `args` of the `Playground` story as start values. A docs file `args` key wins over them. Set the config key `stories` to `false` to stop this.
- **A bad sample.** A sample that names an unknown input, or a value that is not an option, adds a warning to `gaps`.
- **Content.** The Playground has a Content tab for the content between the tags. The text between the tags of the first example (for example `Save changes` in `<nn-button>Save changes</nn-button>`) is the start content. Only plain text is taken. A docs file `content` key is the next choice. The tab tells which slot each piece of content goes to, and warns about content that matches no slot.

## Move notes and arrows: Edit layout

neo-docs puts the notes and arrows in the best place it can find. In `neo-docs dev`, you can move them:

1. Open a component page and press **Edit layout** (or press `E`).
2. Drag a note, or drag an arrow handle. You can also focus one and use the arrow keys. Notes snap to 8 px. An arrow tip stays on its part.
3. Press **Save** (`Cmd+S` or `Ctrl+S`). **Undo**, **Reset note**, **Reset arrow**, **Reset all** and **Re-measure** are in the bar. **Cancel** (`Esc`) leaves without saving.

Save writes the file `neo-docs.layout.json`, next to your config file. Use the config key `site.layout` for another path. Commit this file. The built site uses it. Edit layout is not in the built site, and it is off on a narrow, stacked stage.

The file holds the move of each note from its automatic place, and the change of each arrow:

```json
{
  "nn-button": {
    "pick-a-style": { "dx": 8, "dy": -16, "wire": { "tip": { "edge": "top", "at": 0.4 } } }
  }
}
```

The first key is the component id. The second is the note key: the title in lower case, with dashes. `tip` is the edge of the part and the place along it (0 to 1). `bend` and `start` can also be in `wire`. The dev server checks the file and writes it in a fixed order, so a change gives a clean diff. You can edit it by hand, but the editor is easier.

## Worked example: nn-button

The button of `examples/ui-kit` is an Angular Material button in a small component. It has four tag titles and no docs file.

**1. Tag the inputs** in [button.component.ts](../examples/ui-kit/src/lib/button/button.component.ts):

```ts
export class ButtonComponent {
  /**
   * The icon next to the text.
   * @anatomy Add an icon
   */
  readonly icon = input<ButtonIcon>('none');
  /**
   * The side of the text that the icon is on.
   * @anatomy Add an icon
   */
  readonly iconPosition = input<ButtonIconPosition>('start');
  /**
   * The text of the button. You can also put the text between the tags.
   * @anatomy Write the label
   */
  readonly label = input('');
  /**
   * The look of the button.
   * @anatomy Pick a style
   */
  readonly variant = input<ButtonVariant>('filled');
  /**
   * The size of the button.
   * @anatomy Pick a style
   */
  readonly size = input<ButtonSize>('medium');
  /**
   * Stops clicks and dims the button.
   * @anatomy Pause the button
   */
  readonly disabled = input(false);
  /** Sent when the user presses the button. */
  readonly pressed = output<void>();
}
```

**2. Write the first example** in [button.examples.md](../examples/ui-kit/src/lib/button/button.examples.md). It gives the start state. The front matter names two inner parts, so the arrows find them:

````md
---
anatomy:
  parts:
    label: .mdc-button__label
    icon: mat-icon
---

## Main action

Use one filled button for the main action of a screen.

```html example
<nn-button label="Save changes" icon="save" variant="filled" />
```
````

**3. Run `npx neo-docs dev`** and open the page of the button. The result is the picture at the top of this guide:

- "Add an icon" has `icon`, a list, and `iconPosition`, a set of buttons. The name `icon` aims at the part `icon`. When the reader picks `end`, the arrow follows the icon.
- "Write the label" has a text box for `label`. It aims at the part `label`.
- "Pick a style" has `variant`, a list because it has 5 options, and `size`, a set of buttons because it has 3 short ones. `variant` matches no rule, so the arrow points at `root`, the box of the component.
- "Pause the button" has one switch for `disabled`. It is a boolean with a state name, so the arrow looks for `input`, `choice` and `button`, and finds the `button` element.
- Two arrow tips have a fixed place in [neo-docs.layout.json](../examples/ui-kit/neo-docs.layout.json). See [Edit layout](#move-notes-and-arrows-edit-layout).
- `pressed` is an output. Outputs are not notes. They show in the Events tab of the Playground.

The live page is at [the demo](https://neodocs.ngnomads.dev/demo/#/nn-button/overview).

## Check your work

```sh
npx neo-docs check    # compiles every example; prints file:line problems
npx neo-docs build    # writes the site and library.json
```

Read `gaps` in `library.json`. Each warning names the component, the input and the fix.
