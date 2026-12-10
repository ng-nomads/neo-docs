# Anatomy tags: a guide for library authors

This is the reference for tags and docs files. For the big picture, a worked example and the layout editor, read [How the anatomy works](anatomy.md).

neo-docs shows a component with notes around it. Each note is a **section**: a short title, a few inputs, and an arrow to a part of the component. You can set the sections in the library source with one JSDoc tag, `@anatomy`. You can also set them in a docs file next to the library. This guide shows both.

## 1. The `@anatomy` tag

Put the tag in the JSDoc of an input:

```ts
/**
 * Text shown above the field.
 * @anatomy Name the field
 */
readonly label = input('');
```

`@anatomy <Section title>` puts the input in the section with that title.

| Rule | Detail |
| --- | --- |
| Section order | The order in which the titles first appear in the source. Inherited inputs come first, then the class's own inputs. |
| Input order | Source order inside a section. |
| Fixed position | `@anatomy Name the field \| order=2` moves the section to position 2. Sections with no `order` keep their first-appearance order. |
| Same title | Inputs with the same title (same spelling) go in the same section. |
| Title style | Start with a verb. Use 2 to 5 words: "Name the field", "Pick a field style". |

The tag works on: `input()`, `input.required()`, `model()`, `@Input()` on a property, `@Input()` on a setter, and names in `inputs: []` metadata (put the tag on the property). An inherited input keeps its tag.

## 2. The control comes from the type

You do not choose the control. neo-docs reads the TypeScript type.

| Type of the input | Control (`input.control`) | Widget (`input.widget`) |
| --- | --- | --- |
| `boolean` | `boolean` | `switch` |
| Union of string literals, or an enum | `options` | `select`; `segmented` when there are 3 options or fewer and each is 12 characters or fewer |
| `number` | `number` | `number` |
| `string` | `text` | `text` |
| Object or interface (JSON-safe) | `json` | `json` |
| Function, class instance (for example `ErrorStateMatcher`), `TemplateRef` | `none` | `none` |

A tagged input with the widget `none` cannot be edited. neo-docs leaves it out of the sections and adds a warning to `gaps` in `library.json`.

## 3. The docs file (sidecar)

One file per component. The config key `docs.sidecars` gives the path pattern, for example `docs/**/*.docs.json`.

```json
{
  "component": "TextInputComponent",
  "sections": { "Name the field": { "part": "label", "side": "left", "note": "optional subtitle" } },
  "slots": [ { "name": "startIcon", "part": ".input-text__prefix", "reservable": true, "size": 24 } ],
  "samples": { "Default": { "label": "Email", "required": true } },
  "anatomy": { "Add icons": ["startIcon", "endIcon", "reserveStartIconSpace"] }
}
```

| Key | Meaning |
| --- | --- |
| `component` | The class name. Required. |
| `sections` | Per section title: `part` (the part name or names the arrow aims at), `side` (`left` or `right`), `note` (optional subtitle). Works with tags and with `anatomy`. |
| `slots` | The places in the component that you can fill, with the CSS selector `part`. A `reservable` slot makes the doc-only arg `reserve<Name>Space` (boolean, default `false`). `size` is the size in px of the room to keep. |
| `samples` | Named sets of input values. The first set is the start state. The stage shows a switcher. |
| `anatomy` | Section title to a list of input names. Used when the source has no tags. The keys `parts` (part name to CSS selector) and `groups` (older form, still read) are reserved. |

A doc-only arg, such as `reserveStartIconSpace`, is not an input of the component. The stage uses it and does not pass it to the component. List it in a section like any input.

### Samples

- The first sample set is the start state.
- A required input that a sample does not set gets a default by type. The defaults come from `samples` in `neo-docs.config.json`: `"samples": { "string": "Sample text", "number": 1, "boolean": false }`. A select gets its first option. A JSON input gets its generated sample.
- A sample that names an unknown input, or a value that is not an option, adds a warning to `gaps`.

## 4. Which source wins

| | Tags in source | Docs file `anatomy` | Auto |
| --- | --- | --- | --- |
| Sections | Used when at least one input has a tag. | Used when there are no tags. | Used when there are neither. |
| `source` in `library.json` | `tags` | `sidecar` | `auto` |
| Part, side, note | From the docs file `sections` | From the docs file `sections` (or older `groups`) | None |
| Doc-only args | Added from the docs file `anatomy` | Added | None |
| Real inputs listed in the docs file `anatomy` | Ignored (warning in `gaps`) | Used | Not applicable |

**Auto.** With neither tags nor a docs file, neo-docs picks at most 6 inputs. Required inputs come first, then switches and selects, then numbers and text. It skips deprecated inputs and inputs that are not editable. It groups them by a name rule into "Set the content", "Set the state", "Pick the style" and "Set the options". Auto sections have no `part`. The arrow target is guessed from the name of the first input (see [anatomy.md](anatomy.md)).

## 5. Full example

Library source:

```ts
@Component({ selector: 'nn-text-input', /* ... */ })
export class TextInputComponent {
  /**
   * Text shown above the field.
   * @anatomy Name the field
   */
  readonly label = input('');

  /**
   * Shows the required mark.
   * @anatomy Name the field
   */
  readonly required = input(false);

  /**
   * The look of the field.
   * @anatomy Pick a field style | order=1
   */
  readonly appearance = input<MatFormFieldAppearance>('fill');

  /**
   * Icon before the text.
   * @anatomy Add icons
   */
  readonly startIcon = input<string | null>(null);
}
```

Docs file `text-input.docs.json`:

```json
{
  "component": "TextInputComponent",
  "sections": {
    "Pick a field style": { "part": "field", "side": "right" },
    "Name the field": { "part": "label field", "side": "left" },
    "Add icons": { "part": "icons-start field", "side": "right", "note": "Both icons are optional" }
  },
  "slots": [ { "name": "startIcon", "part": ".input-text__prefix", "reservable": true, "size": 24 } ],
  "samples": {
    "Default": { "label": "Full name" },
    "Required with icons": { "label": "Email", "required": true, "startIcon": "mail", "reserveStartIconSpace": true }
  },
  "anatomy": { "Add icons": ["reserveStartIconSpace"] }
}
```

Result in `library.json`, on the entry:

```json
"anatomy": {
  "source": "tags",
  "sections": [
    { "title": "Pick a field style", "inputs": ["appearance"], "part": "field", "side": "right" },
    { "title": "Name the field", "inputs": ["label", "required"], "part": "label field", "side": "left" },
    { "title": "Add icons", "inputs": ["startIcon", "reserveStartIconSpace"], "part": "icons-start field", "side": "right", "note": "Both icons are optional" }
  ],
  "slots": [ { "name": "startIcon", "part": ".input-text__prefix", "reservable": true, "size": 24, "reserveArg": "reserveStartIconSpace" } ],
  "docArgs": [ { "name": "reserveStartIconSpace", "docOnly": true, "slot": "startIcon", "type": "boolean", "control": "boolean", "widget": "switch", "defaultValue": false } ],
  "samples": { "Default": { "label": "Full name" }, "Required with icons": { "label": "Email", "required": true, "startIcon": "mail", "reserveStartIconSpace": true } }
}
```

## 6. Check your work

```sh
node prototype/tools/extract/main.cjs        # writes prototype/data/library.json
npm test                                    # every unit test (node --test)
```

Read `gaps` in the output. Each warning names the component, the input and the fix.
