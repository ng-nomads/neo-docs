# Write examples

An example is a short piece of Angular code that the docs site shows live, with its code and a Copy button. You write examples in markdown files. You do not write the component file: neo-docs makes it for you. This guide shows the format. Every form here was run with `neo-docs check` and `neo-docs build`.

Quick links: [how the anatomy works](anatomy.md), [the live demo](https://ng-nomads.github.io/neo-docs/demo/#/nn-text-field/overview).

## A complete sample file

This file is written for the `nn-text-field` of `examples/ui-kit`. Save it as `src/lib/text-field/text-field.examples.md`:

````md
# Text field

## Required field with a hint

Mark a field as required when the form cannot go on without it. The hint tells the user why you ask.

```html example
<nn-text-field label="Email" hint="We never share it." [required]="true" placeholder="you@example.com" />
```

## Read what the user types

Bind `value` with `[(value)]` to a signal. The second block holds the class members.

```html example
<nn-text-field label="Your name" [(value)]="name" />
<p>Hello, {{ name() }}</p>
```

```ts example
readonly name = signal('Ada');
```
````

The page of the component shows each example as a live card with its code:

![The example Read what the user types: a title, a description, the live field and a paragraph, and the Component code with a Copy button](images/examples-example.png)

## Find and name the file

| Rule | Detail |
| --- | --- |
| File name | `<anything>.examples.md`, for example `text-field.examples.md`. |
| Where | Anywhere in the library source. neo-docs always searches the library source with the glob `**/*.examples.md`. |
| Config key `examples` | A glob, relative to the config file, for more places. The default is `**/*.examples.md`. For example `"examples": "patterns/**/*.examples.md"`. |
| README | A `README.md` in the library source is also read when it has an example block or front-matter. |

### Which component the file documents

neo-docs uses the first rule that fits:

1. The front-matter key `component: ClassName`.
2. The only component (or the only component or directive) in the same folder as the file.
3. A component whose file name is the folder name (`text-field/` has `text-field.component.ts`).
4. If none fits, the file is a **pattern page**: examples that use several components. Its group is its folder name.

An unknown `component:` name is an error. If a folder name fits more than one class, neo-docs tells you to add `component:`.

### Front-matter (all keys are optional)

```md
---
component: TextFieldComponent
title: Text field
anatomy:
  parts: { field: input }
  notes:
    Pick a style: [variant, size]
    Pause the button: [disabled]
variants: [required, disabled]
---
```

| Key | Meaning |
| --- | --- |
| `component` | The class name of the component. |
| `title` | The title of the file. It is the title of an example that has no heading above it. |
| `anatomy.parts` | Part name to CSS selector, for the arrows. See [how the anatomy works](anatomy.md). |
| `anatomy.notes` | Note title to a list of input names. Chooses the notes of the anatomy with no tags in the source. The title is the group: inputs with the same title share one note. See [choose your own notes](anatomy.md#choose-your-own-notes). |
| `anatomy.slots` | The same as `slots` of a docs file. |
| `variants` | Input names (a union, an enum or a boolean) for the axes of the variant grid, for example `[appearance, disabled]`. Without it, neo-docs picks up to two axes. |

Another key is a warning. On a pattern page, `anatomy` and `variants` are a warning.

## The blocks

| What you write | What it does |
| --- | --- |
| `# Heading` or `## Heading` | The title of the examples below it. Use the nearest heading above the block. A heading ends the current example. |
| Prose | The description of the next example: the text between the heading (or the last example) and the block. It is markdown. |
| ` ```html example ` | Starts an example. The block is the template. |
| ` ```ts example ` | The class members of the current example. At most one, and it must come right after an `html example` block in the same section. |
| ` ```json example name="users" ` | A data member `users` of the current example. The name must be a valid identifier. |
| ` ```json mock="GET /api/users" ` | An HTTP mock for the current example. |
| ` ```ts example file="./x.example.ts" ` | A full component file. It is an example of its own. |

Other rules:

- A fenced block needs the word `example` to count, except a `json` block with `mock=`.
- A title that has no heading above it is the front-matter `title`, then the first `#` heading, then the file name.
- Two `html example` blocks under one heading are two examples. They get the same title and the ids end in `-2`.
- Use ` ```ts ` or ` ```typescript `; both work. The languages are `html`, `ts` (`typescript`) and `json`. `css` or another language with `example` is an error. The info string has no `title` or `height` option.
- A block with no closing fence is an error.

### Imports

You do not write the imports. neo-docs finds what the template and the code use, and writes the import lines and the component `imports: []`.

- Library components, directives and pipes come from your public API.
- Angular built-ins come from `@angular/common` and `@angular/forms` (for example `[ngModel]` gives `FormsModule`, `[formGroup]` gives `ReactiveFormsModule`, `| date` gives `DatePipe`). `@if`, `@for`, `@switch`, `@defer` and `@let` need no import.
- Names in the `ts example` block come from `@angular/core`, `@angular/forms`, `@angular/common`, `@angular/common/http`, `@angular/core/rxjs-interop` and `rxjs`, then from your library.
- Write an import line in the `ts example` block to take control. It wins:

```ts
import { computed } from '@angular/core';

readonly base = signal('grace');
readonly upper = computed(() => this.base().toUpperCase());
```

A class that your public API does not export is an error ("is not exported from"). A name that nothing knows is an error ("unknown identifier").

### Data and mocks

A `json example name="..."` block gives a readonly member to the template:

````md
```html example
@for (city of cities; track city) {
  <nn-text-field [label]="city" />
}
```

```json example name="cities"
["Oslo", "Lima"]
```
````

Add `file="./cities.json"` to read the JSON from a file next to the markdown file.

A mock answers an HTTP request of the example, so the preview calls no real server:

````md
```html example
<nn-text-field label="Users" [value]="summary()" />
```

```ts example
private readonly http = inject(HttpClient);
readonly summary = signal('loading');

constructor() {
  this.http.get<{ count: number }>('/api/users').subscribe((reply) => this.summary.set(`${reply.count} users`));
}
```

```json mock="GET /api/users" delay=300
{ "count": 3 }
```
````

- `mock="<METHOD> <url>"`: GET, POST, PUT, PATCH, DELETE or HEAD, and a URL. The method and URL must match the request.
- `delay=<ms>` and `status=<number>` are optional. A status of 400 or more makes an error reply.
- The body is the JSON in the block, or `file="./reply.json"`.
- A data or mock block with no example above it in its section is **shared** by every example of the file. An example's own block wins on the same name or request.
- A request with no mock fails with a message that names the block to add. The config key `preview.network: true` lets unmocked requests go to the real network. The default is `false`.
- The mock is not in the code that Copy gives. The page lists it under "Mock data".

### A full file

Use `file=` when the example needs more than a template and members, for example its own `imports`, styles or a `templateUrl`:

````md
## A whole component

```ts example file="./full-component.example.ts"
```
````

The file must hold one standalone `@Component` class. neo-docs does not change it. It reads the class name and the template to find the components that it uses. The path is relative to the markdown file. A missing file is an error.

## What the page shows

- Each example is a card: the title, the description, the live component, and the code.
- The code has two tabs. **Component** is the full file: every import and one standalone component with the selector `neo-ex-<id>`. **Template** is only your `html` block.
- **Copy** copies the tab that is open. On the Component tab it is a complete file that you can paste into an app.
- An example whose template has one root element that is a library component also sets a sample for the anatomy of that component. See [how the anatomy works](anatomy.md).
- Examples of one component are on its page. An example that uses other components is also listed on their pages.

## Check the examples

```sh
npx neo-docs check
```

`check` runs offline. It prints `file:line: level: message`, with the line of the markdown file. It exits with 1 when there is an error. Warnings do not fail it.

It finds:

- a block with no closing fence, a `ts` block with no `html` block, a second `ts` block, a bad `mock=`, a `json` block with no `name`, JSON that does not parse, a missing `file`, front-matter that is not valid YAML;
- a template that does not parse, an element that no component or built-in matches, a pipe that does not exist;
- a boolean input set as a plain attribute (`required`) when the input has no `booleanAttribute`. Write `[required]="true"` or add `transform: booleanAttribute`;
- a compile error in the generated component, with strict type checks and `strictTemplates`, shown at the line of the markdown file. The compile step starts after the errors above are fixed.

It warns when:

- an example has no description;
- a component has more than 6 examples;
- an example only changes one switch, select or buttons input of its root component. The variant grid shows that already.

## Mistakes to avoid

| Mistake | Fix |
| --- | --- |
| A `ts example` block with no `html example` block above it | Put the `html` block first. |
| `class Foo { ... }` in the `ts example` block | Write only the members. neo-docs makes the class. |
| An example for every value of an input | Let the variant grid show them. Write an example for a use case. |
| A selector from another library | Use a component of this library, or an Angular built-in. |
