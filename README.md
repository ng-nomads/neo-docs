# @ng-nomads/neo-docs

[![npm version](https://img.shields.io/npm/v/@ng-nomads/neo-docs)](https://www.npmjs.com/package/@ng-nomads/neo-docs)
[![License: MIT](https://img.shields.io/npm/l/@ng-nomads/neo-docs)](https://github.com/ng-nomads/neo-docs/blob/main/LICENSE)
[![CI](https://github.com/ng-nomads/neo-docs/actions/workflows/ci.yml/badge.svg)](https://github.com/ng-nomads/neo-docs/actions/workflows/ci.yml)

A docs site generator for Angular libraries, for library authors: API tables, examples, a playground and a live anatomy view, all made from your source.

Site: [neodocs.ngnomads.dev](https://neodocs.ngnomads.dev/) · **[Live demo](https://neodocs.ngnomads.dev/demo/)** · [npm](https://www.npmjs.com/package/@ng-nomads/neo-docs)

![The neo-docs anatomy view of a Material button: the live button in the centre, handwritten notes with controls around it](https://neodocs.ngnomads.dev/assets/anatomy-hero-light.png)

<p align="center"><img src="https://raw.githubusercontent.com/ng-nomads/neo-docs/main/brand/neo-docs-logo.svg" alt="neo-docs" width="360"></p>

neo-docs makes a docs site for an Angular library. It reads the source and writes the API tables, the examples, a playground and a live anatomy view of each component. It also checks the docs and writes a static site that any host can serve.

## Quick start

Run these in the repo of your Angular library. You need Node 22.12 or later.

```sh
npm i -D @ng-nomads/neo-docs
npx neo-docs dev      # live site on http://localhost:8888/, with live reload
npx neo-docs build    # static site in dist/neo-docs
```

You get a docs site with an API table, examples, a playground and an anatomy view for each component. To try it without an install, run `npx @ng-nomads/neo-docs build`.

## Contents

- [Zero config](#zero-config)
- [Publish in CI](#publish-in-ci): GitHub, GitLab and other hosts
- [Files for AI tools](#files-for-ai-tools)
- [Make an anatomy](#make-an-anatomy)
- [Config](#config)
- [Commands (CLI reference)](#commands)
- [Bundle analyzer](#bundle-analyzer)
- [Monorepos](#monorepos) and [Theming](#theming)
- [Features](#features) and [Requirements](#requirements)
- [Contributing](#contributing)

## Zero config

You need no config. neo-docs finds every library in `angular.json`, in an Nx `project.json` or in the package workspaces. Add `neo-docs.config.json` to change the defaults. There is no `init` command. Write the file by hand.

neo-docs writes its work files to `.neo-docs/`. The folder ignores itself, and it is safe to delete. neo-docs never writes into `node_modules`.

## Publish in CI

Each push to the main branch checks the docs and publishes the site. Pick your host.

<details open>
<summary><strong>GitHub</strong> — <code>.github/workflows/docs.yml</code></summary>

Set the repo to **Settings → Pages → Source: GitHub Actions**.

```yaml
name: docs
on:
  push: { branches: [main] }
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  docs:
    runs-on: ubuntu-latest
    environment: github-pages
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npx neo-docs check
      - run: npx neo-docs build --out site
      - uses: actions/upload-pages-artifact@v3
        with: { path: site }
      - uses: actions/deploy-pages@v4
```

</details>

<details>
<summary><strong>GitLab</strong> — <code>.gitlab-ci.yml</code></summary>

GitLab Pages serves the `public` folder of the job named `pages`.

```yaml
pages:
  image: node:22
  cache:
    key: { files: [package-lock.json] }
    paths: [.npm/]
  script:
    - npm ci --cache .npm --prefer-offline
    - npx neo-docs check
    - npx neo-docs build --out public
  artifacts:
    paths: [public]
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
```

</details>

The site uses relative links, so it works in a sub-path such as `https://<group>.gitlab.io/<project>/`.

## Files for AI tools

`build` also writes plain text files that an AI assistant can read. You write nothing: neo-docs makes them from the TypeScript source, and they change with your code.

| File | Content |
| --- | --- |
| `llms.txt` | The index, in the [llms.txt](https://llmstxt.org) format: a link and a short text per component. |
| `llms-full.txt` | Every public component and directive, in one file at the root of the site. |
| `llms/<component>.llms.txt` | One component: import, selector, inputs, outputs, slots, types and examples. |
| `llms/<component>.example.ts` | A standalone component that uses it. |

```text
dist/neo-docs/
├── index.html
├── llms.txt
├── llms-full.txt
└── llms/
    ├── nn-button.llms.txt
    ├── nn-button.example.ts
    └── …
```

They are on by default. To turn them off, set `"site": { "llms": false }`. `dev` serves the same files, for example `http://localhost:8888/llms.txt`.

Read more: [Files for AI tools](https://github.com/ng-nomads/neo-docs/blob/main/docs/llms.md), with the structure for more than one library.

## Make an anatomy

The top of a component page is the anatomy: the live component, handwritten notes with controls, and an arrow from each note to the part it changes. You do not need to tag anything. Tags are optional.

1. **Start with nothing.** Write a `*.examples.md` file next to the component. The first example sets the start state. neo-docs picks the notes by itself: up to 6 inputs, in up to four notes ("Set the content", "Set the state", "Pick the style", "Set the options").

   ````md
   ## Main action

   Use one filled button for the main action.

   ```html example
   <nn-button variant="filled">Save changes</nn-button>
   ```
   ````

2. **Choose the notes (optional).** Put `@anatomy` and a title in the JSDoc of an input. The title is the group: inputs with the same title share one note. A different title makes a separate note.

   ```ts
   /** @anatomy Pick a style */
   readonly variant = input<ButtonVariant>('filled');
   /** @anatomy Pick a style */
   readonly size = input<ButtonSize>('medium');
   /** @anatomy Pause the button */
   readonly disabled = input(false);
   ```

   You can also list the notes in the front matter of the examples file (`anatomy.notes`) or in a `*.docs.json` file. All or nothing: when a component has any chosen note, automatic notes are off for it. Only the chosen inputs are notes.

3. **Run the site.** `npx neo-docs check` compiles every example. `npx neo-docs dev` starts the live site. Use Edit layout to move the notes and arrows, then save.

Every input is in the API table and in the Playground, tagged or not. Outputs are never notes. They are in the API table and in the Events tab of the Playground.

Read more: [How the anatomy works](https://github.com/ng-nomads/neo-docs/blob/main/docs/anatomy.md) and [Write examples](https://github.com/ng-nomads/neo-docs/blob/main/docs/examples.md).

## Config

No config is needed to start. Add a key only when you need to change something. Paths are relative to the config file.

### 1. Start with no config

```sh
npx neo-docs dev
npx neo-docs build
```

neo-docs finds your libraries from `angular.json`, Nx `project.json` or npm and pnpm workspaces. A library is a project with an `ng-package.json`. Run `npx neo-docs libraries` to see what it found.

### 2. Pick the libraries

Is the wrong library found? Do you want one library only? Add `neo-docs.config.json` in the folder where you run neo-docs. This is all it needs. The name is a placeholder for your own package:

```json
{ "libraries": { "include": ["@ng-nomads/ui-kit"] } }
```

### 3. Add a key when you need it

Each key is optional. Put it in the same file.

| Key | Purpose | Default | Example |
| --- | --- | --- | --- |
| `preview.styles`, `preview.fonts` | Give the components their global styles and fonts. | none | `"preview": { "styles": ["projects/ui-kit/src/styles.scss"] }` |
| `examples` | Change where the example files are. A glob. | `**/*.examples.md` | `"examples": "docs/**/*.examples.md"` |
| `site.theme` | Set the colours of the site. See [docs/theming.md](https://github.com/ng-nomads/neo-docs/blob/main/docs/theming.md). | system mode, preset `azure` | `"site": { "theme": { "seed": "#0f766e" } }` |
| `quality` | Show lint, test and coverage results on the pages. | off | `"quality": { "lint": { "enabled": true }, "tests": { "enabled": true } }` |
| `guides` | Choose the markdown pages that become guides. | README, CONTRIBUTING, CHANGELOG, `docs/**/*.md` | `"guides": { "exclude": ["**/CLAUDE.md"] }` |
| `relations.exclude` | Hide package items in the relation trees and diagrams. | nothing hidden | `"relations": { "exclude": ["rxjs*"] }` |
| `site.dashboard` | Turn the dashboard off. | on | `"site": { "dashboard": false }` |
| `site.llms` | Turn off the files for AI tools (`llms.txt`, `llms-full.txt`, `llms/`). See [docs/llms.md](https://github.com/ng-nomads/neo-docs/blob/main/docs/llms.md). | on | `"site": { "llms": false }` |
| `libraries` | Document some libraries of a monorepo, not all. See [docs/monorepos.md](https://github.com/ng-nomads/neo-docs/blob/main/docs/monorepos.md). | all | `"libraries": { "exclude": ["@ng-nomads/ui-testing"] }` |
| `analyze` | Show the Bundle page: the production bundle of your app. See [Bundle analyzer](#bundle-analyzer). | off | `"analyze": { "enabled": true }` |

`relations.exclude` removes package items from the relation trees and diagrams. A pattern is a package (`@angular/common`), a glob (`@angular/*`, `rxjs*`) or one item (`@angular/core#ElementRef`, `*#Ng*`). Your own library items always stay. The dashboard shows how many items are hidden.

A config can also name one library with `library` (`root`, `entry`, `sourceDir` and `importName`, all four). The selectors can use any prefix, for example `nn-button`. All options are in [docs/PLAN.md](https://github.com/ng-nomads/neo-docs/blob/main/docs/PLAN.md).

## Commands

The config file is `--config <file>`, else the `NEO_DOCS_CONFIG` variable, else `neo-docs.config.json` in the current folder.

| Command | Option | Meaning |
| --- | --- | --- |
| `neo-docs dev` | `--config <file>` | Use this config file. |
| | `--port <n>` | Use this port. Without it: `NEO_DOCS_PORT`, else `PORT`, else 8888. |
| | `--strict-port` | Stop when the port is in use. Without it, neo-docs uses the next free port. |
| | `--library <slug or package>` | Document only this library. Repeat it for more. The start is faster. |
| | `--shell-only` | Write the shell data only. No preview build. |
| | `--site <folder>` | The folder that holds the site files. |
| `neo-docs build` | `--config <file>` | Use this config file. |
| | `--out <folder>` | Write the site here. Default: `dist/neo-docs` when installed, else `./site`. |
| | `--library <slug or package>` | Build only this library. Repeat it for more. |
| | `--split` | Write one site per library in `<out>/<slug>/`. Links between them are relative. |
| | `--cache <folder>` | Copy a site from this folder when its key did not change. |
| `neo-docs check` | `--config <file>` | Use this config file. |
| | `--library <slug or package>` | Check only this library. Repeat it for more. |
| `neo-docs analyze` | `--config <file>` | Use this config file. |
| | `--project <name>` | Analyze this application project of `angular.json`. Needed when there is more than one. |
| | `--stats <file>` | Read this esbuild stats file (`ng build --stats-json`). Do not build. |
| | `--out <folder>` | Write the analysis here. Default: `.neo-docs/analyze/<project>/`. |
| `neo-docs libraries` | `--config <file>` | Use this config file. |
| | `--json` | Print JSON. |
| | `--changed <git ref>` | Print only the slugs of the libraries that changed since the ref, and the libraries that use them. |

Notes:

- `dev` has hot reload. A save rebuilds what it changes, and the open page updates in place.
- `build` has no watch code and no dev code. The same input gives the same bytes.
- `libraries` only reads. It exits with 1 on a config error.
- `check` exits with 1 when a check fails.
- `analyze` exits with 1 when a budget has an error.

## Bundle analyzer

`neo-docs analyze` builds your Angular app for production and measures it. It needs the `@angular/build:application` builder.

```sh
npx neo-docs analyze                     # the only app in angular.json
npx neo-docs analyze --project shop      # one app of many
```

It prints the initial and lazy sizes (raw, gzip and brotli), the biggest packages and the result of each budget in `angular.json`. It writes `.neo-docs/analyze/<project>/analyze.json`. Your `dist` folder does not change.

The Bundle page is off by default. Turn it on to see the chunks, the packages, a treemap, the biggest source files and the budgets in the site:

```json
{ "analyze": { "enabled": true } }
```

With it on, `neo-docs build` runs the analysis. `neo-docs dev` shows the last analysis: run `neo-docs analyze` again to update it. Other keys: `project`, `configuration` (default `production`) and `statsFile` (an existing stats file; then nothing is built).

Sizes of files are measured. Sizes of packages and source files are shares of the raw size: esbuild counts them before the Angular optimizer runs, and neo-docs scales them to the real file size.

Stop CI on a budget error:

```yaml
- run: npm ci
- run: npx neo-docs analyze   # exit code 1 when a budget has an error
```

## Monorepos

For a repo with more than one library or more than one entry point, leave out `library` or use `libraries`. See [docs/monorepos.md](https://github.com/ng-nomads/neo-docs/blob/main/docs/monorepos.md).

## Theming

Light and dark mode, presets, a seed colour and tokens. See [docs/theming.md](https://github.com/ng-nomads/neo-docs/blob/main/docs/theming.md).

## Features

- Anatomy: the live component with notes and arrows around it.
- API from the AST: inputs, outputs, slots, types and defaults come from the code.
- Examples: plain Angular in `*.examples.md` files. The check compiles them.
- Playground: change every input, the content and the template. Copy the code.
- Guides and Mermaid: markdown files become pages, and Mermaid diagrams render in them.
- Dashboard and relation diagrams: counts per kind, class and composition diagrams, a library map.
- Themes: light and dark, presets, a seed colour, tokens and extra CSS.
- Quality reports: lint, test and coverage results on each component page.
- Multi-library: one site for a monorepo, with a switcher, search scope and split sites.
- Bundle analyzer: initial and lazy chunks, packages, a treemap and your budgets. It stops CI on a budget error.

## Requirements

- Node 22.12 or later.
- Your own Angular 20 to 22, with `@angular/cli` and `@angular/build`, and TypeScript. neo-docs uses the ones in your project.
- `zone.js` only when your project uses it.

## Contributing

See [CONTRIBUTING.md](https://github.com/ng-nomads/neo-docs/blob/main/CONTRIBUTING.md).

## License

MIT
