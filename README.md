<p align="center"><img src="brand/neo-docs-logo.svg" alt="neo-docs" width="360"></p>

# @ng-nomads/neo-docs

Docs for Angular libraries, with the live component in the centre.

[![npm version](https://img.shields.io/npm/v/@ng-nomads/neo-docs)](https://www.npmjs.com/package/@ng-nomads/neo-docs)
[![License: MIT](https://img.shields.io/npm/l/@ng-nomads/neo-docs)](LICENSE)
[![CI](https://github.com/ng-nomads/neo-docs/actions/workflows/ci.yml/badge.svg)](https://github.com/ng-nomads/neo-docs/actions/workflows/ci.yml)

**[Live demo](https://ng-nomads.github.io/neo-docs/demo/)** · [Website](https://ng-nomads.github.io/neo-docs/) · [npm](https://www.npmjs.com/package/@ng-nomads/neo-docs)

![The neo-docs anatomy view of a text input: the live field in the centre, handwritten notes with controls around it](https://ng-nomads.github.io/neo-docs/assets/anatomy-hero-light.png)

neo-docs makes a docs site for an Angular library. It reads the source and writes the API tables, the examples, a playground and a live anatomy view of each component. It also checks the docs and writes a static site that any host can serve.

## Install

```sh
npm i -D @ng-nomads/neo-docs
```

Run it once without an install:

```sh
npx @ng-nomads/neo-docs build
```

## Quick start

```sh
npx neo-docs dev      # live site on http://localhost:8888/, with live reload
npx neo-docs build    # static site in dist/neo-docs
```

- `dev` uses port 8888. Use `--port <n>` for another port. When the port is busy, neo-docs uses the next free port.
- `build` writes the site to `dist/neo-docs` when the package is installed. Use `--out <folder>` for another folder.
- Use `--config <file>` to read another config file.

You need no config. neo-docs finds every library in `angular.json`, in an Nx `project.json` or in the package workspaces. Add `neo-docs.config.json` to change the defaults. There is no `init` command. Write the file by hand.

neo-docs writes its work files to `.neo-docs/`. The folder ignores itself, and it is safe to delete. neo-docs never writes into `node_modules`.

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
| `site.theme` | Set the colours of the site. See [docs/theming.md](docs/theming.md). | system mode, preset `azure` | `"site": { "theme": { "seed": "#0f766e" } }` |
| `quality` | Show lint, test and coverage results on the pages. | off | `"quality": { "lint": { "enabled": true }, "tests": { "enabled": true } }` |
| `guides` | Choose the markdown pages that become guides. | README, CONTRIBUTING, CHANGELOG, `docs/**/*.md` | `"guides": { "exclude": ["**/CLAUDE.md"] }` |
| `relations.exclude` | Hide package items in the relation trees and diagrams. | nothing hidden | `"relations": { "exclude": ["rxjs*"] }` |
| `site.dashboard` | Turn the dashboard off. | on | `"site": { "dashboard": false }` |
| `libraries` | Document some libraries of a monorepo, not all. See [docs/monorepos.md](docs/monorepos.md). | all | `"libraries": { "exclude": ["@ng-nomads/ui-testing"] }` |

`relations.exclude` removes package items from the relation trees and diagrams. A pattern is a package (`@angular/common`), a glob (`@angular/*`, `rxjs*`) or one item (`@angular/core#ElementRef`, `*#Ng*`). Your own library items always stay. The dashboard shows how many items are hidden.

A config can also name one library with `library` (`root`, `entry`, `sourceDir` and `importName`, all four). The selectors can use any prefix, for example `nn-button`. All options are in [docs/PLAN.md](docs/PLAN.md).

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
| `neo-docs libraries` | `--config <file>` | Use this config file. |
| | `--json` | Print JSON. |
| | `--changed <git ref>` | Print only the slugs of the libraries that changed since the ref, and the libraries that use them. |

Notes:

- `dev` has hot reload. A save rebuilds what it changes, and the open page updates in place.
- `build` has no watch code and no dev code. The same input gives the same bytes.
- `libraries` only reads. It exits with 1 on a config error.
- `check` exits with 1 when a check fails.

## Monorepos

For a repo with more than one library or more than one entry point, leave out `library` or use `libraries`. See [docs/monorepos.md](docs/monorepos.md).

## Theming

Light and dark mode, presets, a seed colour and tokens. See [docs/theming.md](docs/theming.md).

## Features

- Anatomy hero: the live component with notes and arrows around it.
- API from the AST: inputs, outputs, slots, types and defaults come from the code.
- Examples: plain Angular in `*.examples.md` files. The check compiles them.
- Playground: change every input, the content and the template. Copy the code.
- Guides and Mermaid: markdown files become pages, and Mermaid diagrams render in them.
- Dashboard and relation diagrams: counts per kind, class and composition diagrams, a library map.
- Themes: light and dark, presets, a seed colour, tokens and extra CSS.
- Quality reports: lint, test and coverage results on each component page.
- Multi-library: one site for a monorepo, with a switcher, search scope and split sites.

## Requirements

- Node 22.12 or later.
- Your own Angular 20 to 22, with `@angular/cli` and `@angular/build`, and TypeScript. neo-docs uses the ones in your project.
- `zone.js` only when your project uses it.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT
