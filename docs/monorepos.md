# Monorepos and more than one library

This page is for library teams. It tells you how neo-docs documents a repo with more than one Angular library.
Design and reasons: `docs/MULTI-LIBRARY.md`.

With one library, nothing changes. The site has no library prefix and no switcher.

## How neo-docs finds libraries

Neo-docs reads the workspace files in this order. The first source that gives a result wins.

| Order | Source | What neo-docs keeps |
| --- | --- | --- |
| 1 | `angular.json` | Projects with `projectType: "library"`. |
| 2 | `project.json` (Nx) | Library projects with an ng-packagr build target, or with an `ng-package.json`. |
| 3 | `workspaces` in `package.json`, and `pnpm-workspace.yaml` | Folders with an `ng-package.json`. |
| 4 | No workspace file | Every `ng-package.json` that has a `package.json` next to it. |

- A project is a library only when its root has an `ng-package.json`.
- Applications are skipped. Packages that are not Angular packages are skipped.
- Neo-docs does not run Nx. It does not read the Nx project graph.
- Run `neo-docs libraries` to see what neo-docs found. It lists each skipped project and the reason.

## Secondary entry points

A library can have more than one entry point, for example `@ng-nomads/ui-core` and `@ng-nomads/ui-core/icons`.
Each folder with an `ng-package.json` below the library root is one entry point.

- Neo-docs reads the `lib.entryFile` of each file. The default is `src/public-api.ts`.
- A component of a secondary entry point shows its full import path, for example `@ng-nomads/ui-core/icons`.
- Search has an Entry point filter when the results come from more than one entry point.
- A declaration that two entry points export has one page. The page says "Also exported from".
- Source files win over `dist` and over `node_modules`. Neo-docs does not read `dist`.

## The `libraries` config

Neo-docs has three config forms.

| Form | Config | Use |
| --- | --- | --- |
| A | `library` | One library. No detection. The paths are the ones you give. |
| B | no `library`, no `libraries` | Document every library that neo-docs finds. |
| C | `libraries` | Find the libraries, filter them, and change the settings of one library. |

`library` and `libraries` together stop the run with one sentence.

Form B is the config of the test site `trial-multi/neo-docs.config.json`:

```json
{
  "workspace": { "root": "../prototype/tools/extract/fixtures/multi-library/angular-cli" },
  "site": { "theme": { "mode": "auto", "preset": "azure" } }
}
```

Form C adds `libraries`:

```json
{
  "workspace": { "root": "../my-repo", "tsconfig": "tsconfig.base.json" },
  "libraries": {
    "include": ["@ng-nomads/*"],
    "exclude": ["@ng-nomads/ui-testing"],
    "order": ["@ng-nomads/ui-core", "@ng-nomads/ui-forms"],
    "settings": {
      "@ng-nomads/ui-charts": {
        "slug": "charts",
        "title": "Charts",
        "components": { "exclude": ["**/internal/**"] },
        "preview": { "styles": ["{lib}/src/styles/theme.scss"] }
      },
      "@ng-nomads/legacy-grid": { "root": "vendor/legacy-grid", "entry": "src/index.ts" }
    }
  },
  "components": { "publicOnly": true }
}
```

| Key | Meaning |
| --- | --- |
| `include`, `exclude` | Package name patterns. `*` is a wildcard. `exclude` wins. |
| `order` | The order in the menu. The first library is the default library. |
| `settings.<package>` | Settings of one library. |
| `settings.<package>.root` | Adds a library that detection does not see. |

A pattern that matches nothing is a warning in `neo-docs check`.
A setting for an unknown package with no `root` is an error.
Each config error is one sentence that starts with `Config error:`.

## Settings of one library

| Block | Per library | Notes |
| --- | --- | --- |
| `components`, `groups`, `quality`, `guides` | Yes | Paths are relative to the library root. |
| `docs`, `examples`, `stories`, `sidecars`, `samples` | Yes | Same. |
| `preview` | Yes | `styles`, `fonts`, `head`, `providers`, `stubs`, `zone`, `canvas`, `assets`, `generate`, `split`, `dependencyStyles`. |
| `slug`, `title`, `description` | Yes | |
| `site`, `ai`, `playground`, `workspace` | No | They apply to the whole site. |

Merge rules:

1. The top-level block is the default for every library.
2. The library block lies over it.
3. An object merges key by key.
4. An array replaces the default array. There is no deep merge of arrays.
5. Top-level `guides` is not a default for the libraries. It selects the workspace guides.

Placeholders in paths: `{lib}` is the library root. `{workspace}` is the workspace root. `{config}` is the config folder.

## Ids and URLs

The library slug is the last part of the package name: `@ng-nomads/ui-core` gives `ui-core`.
If two packages give the same slug, neo-docs uses the full name in kebab case. `settings.<package>.slug` sets it by hand.
A slug uses `a-z`, `0-9` and `-`. These slugs are reserved: `guides`, `dashboard`, `examples`, `search`, `all`, `api`, `components`, `libraries`, `preview`, `assets`, `data`.

| Page | One library | More than one library |
| --- | --- | --- |
| Home | `#/` | `#/` (libraries home) |
| Component | `#/<id>` | `#/<slug>/<id>` |
| Dashboard | `#/dashboard` | `#/dashboard` (all libraries), `#/<slug>/dashboard` (one library) |
| Guides | `#/guides` | `#/guides` (workspace), `#/<slug>/guides` (library) |

An old link with no slug still works. If one library has the id, the shell goes there. If more than one has it, the shell shows a chooser.

## Search

- Search covers the current library by default.
- The Library filter widens it. Choose "All libraries" or one named library.
- The index of another library loads only when the reader asks for it.
- The default library is the first one in `libraries.order`, else the first one found.

## Split sites

`neo-docs build --split` writes one site per library in `<out>/<slug>/`.

- Each site is complete and has its own preview.
- Links between libraries are relative: `../<slug>/`. There is no setting for a base URL.
- Put all folders on the same host and keep the folder names.

## Build only the changed libraries in CI

```sh
neo-docs libraries --changed origin/main
```

The command prints one slug per line. It prints the changed libraries and the libraries that use them.
A change to a workspace file (lockfile, `angular.json`, `tsconfig*.json`, the neo-docs config) gives every library.

```sh
for slug in $(neo-docs libraries --changed origin/main); do args="$args --library $slug"; done
neo-docs check $args
neo-docs build --split --cache .neo-docs-cache $args
```

The pull request job needs `fetch-depth: 0` so that git can compare with the base branch.
A full workflow: `docs/dev/ci/github-actions-multi-library.yml`.

## Cache keys

`--cache <folder>` keeps whole built sites. A hit copies the folder. The bytes are the same as a fresh build.
A key is a SHA-256 hash of these inputs:

| Build | Inputs |
| --- | --- |
| All | The neo-docs code, the TypeScript and Angular versions, the config text. |
| One site | Also the `--library` values and the files of the workspace. |
| `--split` | Also the files of the library root, the keys of the libraries it uses, and the list of all libraries. |

A change in `ui-core` rebuilds `ui-forms` when `ui-forms` uses `ui-core`.
A split key does not use the `--library` values. A pull request that builds one library reuses the other sites of `main`.

## What is not supported

| Not supported | Why |
| --- | --- |
| Apps and non-Angular packages | They have no public API to document. |
| Libraries with no `ng-package.json` | Neo-docs cannot find their entry points. |
| Reading `dist` or the Nx project graph | Source is the one source of truth. |
| `site.libraryUrls` | `--split` links are always relative. |
| A link from a guide to a guide of another library | The extractor reports it as a broken link. |
| One preview with two Angular versions | Neo-docs builds one preview group per Angular version. A real second Angular build is not tested. |
| Settings of `site`, `ai`, `playground` or `workspace` per library | They apply to the whole site. |
