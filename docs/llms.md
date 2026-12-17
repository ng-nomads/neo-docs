# Files for AI tools

neo-docs writes plain text files that an AI assistant can read. You write nothing. neo-docs makes them from the TypeScript source of the library, so they change with your code.

They are on by default. See [Turn them off](#turn-them-off).

## Output structure

`npx neo-docs build --out dist/neo-docs` writes the files next to `index.html`:

```text
dist/neo-docs/
├── index.html
├── llms.txt                      the index: one link per component
├── llms-full.txt                 every component in one file
├── llms/
│   ├── nn-button.llms.txt        one component
│   ├── nn-button.example.ts      a standalone component that uses it
│   ├── nn-card.llms.txt
│   ├── nn-card.example.ts
│   └── …
├── assets/
├── data/
└── preview/
```

The file name is the id in the address of the component page. It is usually the selector.

### More than one library

One site for all libraries has one `llms.txt` and one `llms-full.txt`. Each library has its own folder in `llms/`, named with its slug:

```text
dist/neo-docs/
├── llms.txt
├── llms-full.txt
└── llms/
    ├── ui-core/
    │   ├── nn-button.llms.txt
    │   └── nn-button.example.ts
    └── ui-forms/
        ├── nn-text-field.llms.txt
        └── nn-text-field.example.ts
```

With `--split`, each library has its own site, so each site has the full set:

```text
dist/neo-docs/
├── ui-core/
│   ├── llms.txt
│   ├── llms-full.txt
│   └── llms/
└── ui-forms/
    ├── llms.txt
    ├── llms-full.txt
    └── llms/
```

## What is in each file

| File | Content |
| --- | --- |
| `llms.txt` | The index, in the [llms.txt](https://llmstxt.org) format: a title, a summary, then a link and a short text per component. |
| `llms-full.txt` | The text of every component. It can be large. For one component, use its own file. |
| `llms/<component>.llms.txt` | Import, selector, inputs, outputs, content slots, the types it uses and examples. |
| `llms/<component>.example.ts` | A complete standalone component that you can copy. |

Only public components and directives are in the files: the ones that the library exports.

A part of `llms.txt`:

```md
# @ng-nomads/ui-kit

> API and examples of the public Angular components and directives of @ng-nomads/ui-kit 1.0.0.

## Components

- [ButtonComponent](llms/nn-button.llms.txt): A Material button.
```

A part of `llms/nn-button.llms.txt`:

```md
# ButtonComponent

A Material button. Use one filled button for the main action of a screen.

- Import: `import { ButtonComponent } from '@ng-nomads/ui-kit';`
- Selector: `nn-button`
- Kind: component

## Inputs

- `variant: ButtonVariant = 'filled'`: The look of the button. Values: `"filled"`, `"tonal"`, `"outlined"`, `"elevated"`, `"text"`.
```

## Where the content comes from

| Content | Source |
| --- | --- |
| Names, types and default values | The TypeScript source. |
| Descriptions | The JSDoc comments of the class, the inputs and the outputs. |
| Example | The first example of the `*.examples.md` file. See [Write examples](examples.md). Without one, neo-docs generates it from the API, and the text says so. |

To make the files better, write JSDoc comments and one example per component.

## When they are made

- `neo-docs build` writes them on each build.
- `neo-docs dev` makes them on each request, for example `http://localhost:8888/llms.txt`. They always show your last saved change. It writes no files.

## Turn them off

Set `site.llms` to `false` in `neo-docs.config.json`:

```json
{ "site": { "llms": false } }
```

| Value | Result |
| --- | --- |
| `true` (default) | `build` writes the files. `dev` serves them. |
| `false` | `build` writes none of them. `dev` answers 404. |

Another value stops the build with the message `site.llms must be true or false.`

## Hosting

Some hosts, for example GitHub Pages, send a `.ts` file as video, so a browser can download it. The same code is in the `.llms.txt` file. On Netlify and Cloudflare Pages, the `_headers` file of the build sets the correct type.
