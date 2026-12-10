# Multi-library support: design

Status: phases 0 to 8 are done (2026-12-10). Section 13 lists where the code differs from this design. Library teams: read `docs/monorepos.md`.
Scope: one docs site for a repo that holds more than one Angular library, or one library with more than one entry point.
Read with `docs/PLAN.md` sections 2, 3, 4, 7 and 8.

## 0. Decisions at a glance

| # | Topic | Decision |
| --- | --- | --- |
| 1 | Unit | A **library** is one npm package (one `package.json` name, one version). An **entry point** is one APF entry point of that package (`@scope/lib`, `@scope/lib/icons`). An entry point is not a library. |
| 2 | Detection | Find libraries in `angular.json`, then `project.json` (Nx), then `package.json` workspaces and `pnpm-workspace.yaml`. Keep a project only when its root has an `ng-package.json`. Find entry points from every `ng-package.json` under the library root. Read `lib.entryFile`. Never guess the file name. |
| 3 | Config | Keep `library: {...}` as the one-library shorthand. Add `libraries: { include, exclude, order, settings }`. Top-level blocks are defaults. `settings.<package>` overrides them for one library. |
| 4 | Ids and routes | Site id = `<library slug>/<entity id>`. Route = `#/<library slug>/<id>`. With one library there is no prefix. Old links redirect when the id is unique. |
| 5 | Data | One folder per library (`data/libraries/<slug>/`) with the files of today. One small index `data/site.json`. Cross-library edges in `data/relations.json`. `importFrom` is the entry point that exports the declaration. |
| 6 | Program | One TypeScript program for all libraries, with source paths for every entry point. |
| 7 | Preview | One preview app for all libraries. Each iframe loads only the styles, fonts, head and providers of its library. A second preview build only when libraries resolve different Angular versions. |
| 8 | Shell | Library switcher in the header (more than one library). A libraries home and an all-libraries dashboard. One search with a Library facet. The Components menu shows the current library. |
| 9 | CLI | `neo-docs build` builds all libraries into one site. `--library <slug>` limits it. `--split` writes one site per library. `neo-docs libraries` prints what was found and why. |

---

## 1. What the code does today (evidence)

### 1.1 The trial `/icons` entry point is not documented

The trial package has two entry points. `projects/ui-kit/ng-package.json` gives `@ng-nomads/ui-kit`. `projects/ui-kit/icons/ng-package.json` gives `@ng-nomads/ui-kit/icons` (`lib.entryFile: src/public-api.ts`).

The current code does not document the icons entry point:

| Fact | Evidence |
| --- | --- |
| The extractor scans only `library.sourceDir` (`src/lib`). | `extract/program/load-program.cjs`: `listFiles(libraryDir)`. `inventory/declarations/find-declarations.cjs` walks `tools.sourceFiles`, which is the same list. |
| The public API is read from one entry file only. | `extract/run-extract.cjs:40`: `entryFile: path.join(sourceDir, '../public-api.ts')`. It ignores `library.entry` in the config. |
| `importFrom` is always the package name. | `extract/build-entry.cjs:106` and `inventory/declarations/describe-record.cjs:95`: `importFrom: packageName`. |
| The icons files enter the TypeScript program only by chance. | A probe of the program (2026-12-10) finds the 5 icons files. They come in through `src/lib/organism/cards/cards.stories-data.ts`, which imports `../../../../icons/src/public-api`. They are not scanned. |
| None of the 99 icons exports are in the data. | `prototype/data/inventory.json` has 542 entities. 0 have a path in `icons/`. `NnIconName`, `NN_ICONS` and the 97 `nnIcon*` constants are missing. The probe counts 99 exports for `/icons` and 469 for the primary entry point. |
| `icons/icons.adr.md` is not shown. | It is outside `src/lib`, so no component owns it. The guides config does not match it. |
| An example that uses an icon constant fails. | `examples/resolve/typescript-scope.cjs` knows only the primary exports. `nnIconRpa` with no import line gives "unknown identifier". An explicit import line works. |
| The preview compiles icons code. | `trial/neo-docs.config.json` maps `@ng-nomads/ui-kit/icons` to source in `library.tsconfigPaths`. `preview/tools/generate/write-hooks.cjs` writes it to `tsconfig.paths.json`. This is a hand-written workaround. |
| The same interface name is in both entry points. | `NnSvgIcon` is in `src/lib/atoms/icon/svg-icon.model.ts` and in `icons/src/lib/svg-icon.ts`. Today only the first is in the data. With both entry points read, the id rule must keep them apart (section 3.2). |

Answer: **no**. The `/icons` entry point is not handled. It is not wrong in the data. It is absent from the data. The icons entry has no components, so the component pages are correct. The inventory, the dashboard, the search and the example imports are incomplete.

### 1.2 Other single-library assumptions that break first

- `run-extract.cjs` reads `package.json` at `sourceDir/../../package.json`. That works only for the `src/lib` layout.
- A library whose entry file is `src/index.ts` (Nx default) gets no public API. Probe on the fixture `ui-charts`: gap "No package entry file in the program"; all 3 components are `public=false`, `importFrom=null`.
- The preview finds a component by class name (`?entry=<className>`, `preview/src/app/registry/find-entry.ts`). Two libraries with `BadgeComponent` collide.
- The preview imports one namespace (`generated/library-api.ts`: `export * from '<importName>'`). A class from a second entry point is not found.
- `SITE.selectorPrefix` (`prototype/js/core/site-config.js`) is one value (`nn-`). Search and the code generator use it.
- `window.NEO_LIBRARY` is one object. 49 shell modules import `core/library-state.js`, which reads it.
- PLAN 4 says "One config file per library". That rule changes (section 4).

---

## 2. Detection

### 2.1 Terms

| Term | Meaning |
| --- | --- |
| Workspace root | The folder with `angular.json`, `nx.json` or the root `package.json`. The config gives it as `workspace.root` (default: the folder of the config file, or `--root`). |
| Library | One npm package built by ng-packagr. Its root holds `package.json` and `ng-package.json` (or `package.json` with an `ngPackage` key). |
| Entry point | One `ng-package.json` under the library root. The primary one is at the root. A secondary one is in a sub-folder. Import path = package name + `/` + the sub-folder path (ng-packagr rule). |
| Library slug | The URL name of a library. Default: the last part of the package name (`@ng-nomads/ui-core` gives `ui-core`). |

### 2.2 Order of sources (first source that gives a result wins)

1. **`angular.json`** (Angular CLI). Keep projects with `projectType: "library"`. The root is `root`. The ng-package file is `architect.build.options.project` when it is set, else `<root>/ng-package.json`. The tsconfig is `architect.build.options.tsConfig`.
2. **`project.json`** (Nx). Find every `project.json` under the workspace root (skip `node_modules`, `dist`, dot folders). Keep `projectType: "library"` with a build target whose executor is `@nx/angular:package`, `@nx/angular:ng-packagr-lite`, `@nrwl/angular:package` or `@angular/build:ng-packagr`, or with an `ng-package.json` in its root. Read `options.project` and `options.tsConfig`. Do not run Nx. Do not read the Nx project graph.
3. **Package workspaces**. Read `workspaces` in the root `package.json` (array, or object with `packages`) and `packages` in `pnpm-workspace.yaml` (list form only). Expand the globs. Keep a folder only when it has an `ng-package.json` or a `package.json` with `ngPackage`.
4. **Fallback**: no workspace file. Find every `ng-package.json` that has a `package.json` next to it. Each one is a library.

Apps are never documented. An Angular CLI or Nx app has `projectType: "application"`. A workspace package with no `ng-package.json` is not an Angular package. `neo-docs libraries` lists each skipped project with its reason.

### 2.3 Entry points of one library

1. Walk the library root for `ng-package.json` files. Skip `node_modules`, `dist` and dot folders.
2. Skip a folder that is the root of another detected library (a nested package is its own library).
3. For each file, read `lib.entryFile`. Default `src/public-api.ts` (ng-packagr default).
4. Import path: `<package name>` for the root, `<package name>/<sub-folder>` for the others.
5. Sort by import path. The primary entry point is first.

### 2.4 TypeScript paths

- Read the workspace tsconfig (`tsconfig.base.json` for Nx, else `tsconfig.json`) with TypeScript's own `readConfigFile` and `parseJsonConfigFileContent`, so `extends` works.
- For every entry point, set `paths[<import path>] = [<entry file>]`. This overrides the workspace value for that key only. Source always wins over `dist` and over a workspace link in `node_modules`. The trial tsconfig maps the package to `dist/`; neo-docs must not read `dist/`.
- Keep all other workspace paths.
- `library.tsconfigPaths` in the config stays as an override. It is no longer needed for secondary entry points.

### 2.5 Owner of a file

A source file belongs to the entry point whose folder is the longest prefix of the file path. A secondary folder wins over the primary folder. A file under no entry point folder of any library is not a library file. Specs, stories, story helpers and `*.docs.ts` are never read (today's rule).

---

## 3. Config

### 3.1 Forms

```jsonc
// A. Today's form: one library. No discovery. Nothing changes for the trial.
{ "library": { "root": "...", "entry": "...", "sourceDir": "...", "importName": "..." } }

// B. No library key: discover all libraries, document all.
{ "workspace": { "root": "../my-repo" } }

// C. Discover, then filter and override.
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
        "groups": { "order": ["Charts", "Legends"] },
        "quality": { "tests": { "enabled": false } },
        "preview": { "styles": ["{lib}/src/styles/theme.scss"], "fonts": ["https://fonts.googleapis.com/css?family=Inter"] }
      },
      "@ng-nomads/legacy-grid": { "root": "vendor/legacy-grid", "entry": "src/index.ts" }
    }
  },
  "components": { "publicOnly": true },
  "guides": { "include": ["README.md", "docs/**/*.md"] }
}
```

Rules:

- `library` and `libraries` together stop the run with one sentence.
- Form A maps to one library. Its paths keep their meaning: `library.root` is the workspace root, and guide paths stay relative to it.
- `include`, `exclude` and `order` match the package name. `*` is a wildcard. `exclude` wins. A pattern that matches nothing is a warning in `neo-docs check`.
- `settings.<package name>` with a `root` and no detected library adds a manual library. Use it for a layout that detection does not see.
- A setting for a package that is not detected and has no `root` is an error.

### 3.2 What a library can override

| Block | Per library | Path base in `settings` | Merge rule |
| --- | --- | --- | --- |
| `components` | yes | library root (`{lib}`); globs are relative to the entry point folder | object keys replace; arrays replace |
| `groups` | yes | library root | same |
| `quality` | yes | library root; runners come from that project in `angular.json` / `project.json` | same |
| `guides` | yes | library root | same; see 3.3 |
| `docs`, `examples`, `stories`, `sidecars`, `samples` | yes | library root | same |
| `preview` (`styles`, `fonts`, `head`, `providers`, `stubs`, `zone`, `canvas`, `assets`, `generate`) | yes | library root | same |
| `slug`, `title`, `description` | yes | - | - |
| `site`, `ai`, `playground`, `workspace` | no (site-wide) | - | - |

Merge: the top-level block is the default. The library block is laid over it. An object merges key by key. An array replaces the default array. There is no deep array merge, so the result is easy to predict.

Placeholders: `{lib}` = the library root, `{workspace}` = the workspace root, `{config}` = the config folder, `{generated}` = today's meaning. In form A, `{library}` keeps today's meaning (the workspace root).

### 3.3 Guides

- **Workspace guides.** Top-level `guides`, relative to the workspace root. Default: `README.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `docs/**/*.md`. Default exclude: every library root. They show under "All libraries".
- **Library guides.** Relative to each library root. Default: `README.md`, `CHANGELOG.md`, `docs/**/*.md`, and a markdown file at the root of each secondary entry point (`icons/icons.adr.md` in the trial).
- A file is in one place only. A library guide wins over a workspace guide for the same file.
- A link between guides of two libraries becomes a route to the other library.
- Form A keeps today's defaults (relative to the workspace root), so the trial guides do not change.

---

## 4. Ids and routes

### 4.1 Library slug

- Default: the last part of the package name. On a collision (`@ng-nomads/core`, `@other/core`), use the full name in kebab case (`ng-nomads-core`).
- `settings.<package>.slug` overrides it.
- Allowed: `[a-z0-9][a-z0-9-]*`. Reserved: `guides`, `dashboard`, `examples`, `search`, `all`, `api`, `components`, `libraries`, `preview`, `assets`, `data`. A reserved or duplicate slug stops the run with one sentence.

### 4.2 Entity ids

- Inside a library, ids do not change: entry id (`nn-text-input`) and inventory id (`component:nn-text-input`), PLAN 3.2 and 3.5. A library-local file keeps local ids, so single-library tools still work.
- Site id = `<slug>/<local id>`: `ui-core/nn-button`, `ui-core/component:nn-button`. Local ids never hold `/` (kebab case removes it). So a `/` always means "qualified".
- Same name in two entry points of one library (`NnSvgIcon` in the trial): the declaration in the primary entry point keeps the id. The other gets the sub-path: `interface:nn-svg-icon-icons`. Then the file name, then a counter (today's rule in `assign-ids.cjs`).
- Same class name in two libraries (`BadgeComponent` in `ui-core` and `ui-charts`): no change needed. The slug keeps them apart.

### 4.3 Routes

| One library (unchanged) | More than one library |
| --- | --- |
| `#/` home | `#/` libraries home (section 7.1) |
| `#/<id>[/playground\|/present]` | `#/<slug>/<id>[/playground\|/present]` |
| `#/examples/<id>` | `#/<slug>/examples/<id>` |
| `#/guides`, `#/guides/<guide>` | `#/guides/...` = workspace guides; `#/<slug>/guides/...` = library guides |
| `#/dashboard/...` | `#/dashboard` = all-libraries overview; `#/<slug>/dashboard/...` = today's views for one library |

- The data decides the mode, not the URL. With one library, the shell uses no prefix.
- Path routing for the static build (PLAN 7.2): `/<slug>/components/<id>/`, `/<slug>/guides/<guide>/`. One library: today's paths.
- **Old links.** A site that grows from one library to more keeps working. `#/<id>` with no slug: when exactly one library has that id, the shell replaces the hash with `#/<slug>/<id>`. When more than one has it, the shell shows a short chooser: "`nn-label` is in 2 libraries", with one link per library. When none has it, the shell shows today's "not found" page.
- `?args=` and `?content=` keep their meaning.

---

## 5. Data

### 5.1 Layout

```text
data/
  site.json, site.js            # the index: libraries, entry points, counts, file names, hashes
  relations.json                # cross-library edges only
  guides.json, guides.js, guides/   # workspace guides
  libraries/
    ui-core/
      library.json, library.js      # today's schema + `library` block + `importFrom` per entry point
      inventory.json, inventory.js  # today's schema; cross-library targets are qualified ids
      guides.json, guides.js, guides/
      quality/
      search.js                     # small search index (section 7.3)
    ui-forms/ ...
```

With one library (form A or one detected library), the extractor writes today's layout. No path changes. `site.json` is written in both modes, so tools can always start from it.

### 5.2 `site.json` (new, schema 0.6.0)

```ts
interface SiteIndex {
  schemaVersion: string;
  workspace: { name: string; detectedFrom: 'angular.json' | 'project.json' | 'workspaces' | 'ng-package.json' | 'config' };
  libraries: {
    slug: string; name: string; version: string; title: string; description?: string;
    root: string;                                  // relative to the workspace root
    selectorPrefix?: string;                       // from angular.json `prefix`; replaces SITE.selectorPrefix
    entryPoints: { importPath: string; entryFile: string; exportCount: number; componentCount: number }[];
    dependsOn: string[];                           // slugs, from package.json dependencies and peerDependencies
    stats: { components: number; directives: number; declarations: number; guides: number };
    files: { library: string; inventory?: string; guides?: string; search: string };   // hashed names in the build
  }[];
  skipped: { root: string; reason: string }[];
  guides: { count: number; file?: string };
  diagnostics: { level: 'warning' | 'error'; code: string; message: string }[];
}
```

### 5.3 Per-library files: additions

- `library.json` gets `library: { slug, name, version, entryPoints: [{ importPath, entryFile }] }`. Schema 0.6.0, optional fields only.
- Each entry and each inventory entity gets `importFrom` (the entry point) and `entryPoint` (`""` for the primary, `"icons"` for a secondary).
- **Which entry point.** When more than one entry point of a library exports a declaration, `importFrom` is the entry point that owns its file (2.5). When the owner does not export it, use the primary. Else the first in A to Z order. The others go to `alsoExportedFrom`.
- **Re-export of another library** (`ui-forms` exports `ButtonComponent` of `ui-core`): no new entity. `ui-forms/library.json` gets `reexports: [{ name, target: 'ui-core/nn-button', importFrom: '@ng-nomads/ui-forms' }]`. The target entity gets `alsoExportedFrom: ['@ng-nomads/ui-forms']`. Search shows one result. The `ui-core` page says "Also exported from `@ng-nomads/ui-forms`". The code viewer keeps `@ng-nomads/ui-core`.

### 5.4 Cross-library relations

- In one program, `checker.getAliasedSymbol()` resolves `ButtonComponent` in `ui-forms` to the source declaration in `ui-core`. The file owner (2.5) says which library it is.
- In `ui-forms/inventory.json`, the edge `to` is the qualified id `ui-core/component:nn-button`. A `crossRefs[]` list gives `{ id, name, kind, library, importFrom }` for each such target. So the relation tree draws the node with no second file.
- When a target resolves to a `.d.ts` (a library consumed through `dist`, or `source: 'dist'`), match the module specifier to a known entry point import path. Then find the export by name. Else it stays a package external (today's rule).
- `relations.json` holds all cross-library edges in one list. "Used by" from other libraries reads it, so the shell does not load every inventory.
- Template use across libraries works as today: the `imports` array gives the classes, and their selectors come from the same program.

### 5.5 Selector scope and collisions

- A selector index (examples, C7 content matching) has a scope per library: the library itself and the libraries in its `dependsOn`.
- `nn-label` is declared by `ui-forms` and by `ui-charts`. `neo-docs check` reports a warning: two components in one app template with the same selector fail with `NG0300`. Inside the scope of one library there is no ambiguity.
- When a snippet needs two classes with the same name, the code generator aliases the second: `import { BadgeComponent as ChartsBadgeComponent } from '@ng-nomads/ui-charts';`.

---

## 6. Preview app

### 6.1 Options

| | One preview app for all libraries | One preview app per library |
| --- | --- | --- |
| Build time | One Angular build. The fixed part (compiler start, Angular, CDK and Material chunks) is paid one time. | N builds. The fixed part is paid N times. Component code costs the same in both. |
| Dev | One Angular dev server, one watch. | N dev servers, N ports behind the proxy, N times the memory. |
| Style isolation | Possible: each iframe document loads only its library's style bundle (6.2). | Natural. |
| Fonts, head, providers, zone | Per library, chosen at boot from `?lib=`. | Natural. |
| Dependency conflicts | One Angular version per build. | Each build can use its own Angular. |
| Library that uses another | Works: one module graph, one registry. | The dependency library is compiled again in each build that uses it. |
| Output size | One copy of the vendor chunks. | N copies. |

### 6.2 Recommendation: one app, per-library profiles, automatic split

1. One preview build for all libraries that resolve the same `@angular/core` file (resolve it from each library root). That is every Angular CLI repo and every Nx integrated repo.
2. **Styles.** Each library gets one style bundle: an `angular.json` `styles` entry with `inject: false` and `bundleName: "lib-<slug>"`. `main.ts` reads `?lib=<slug>` and adds `<link rel="stylesheet" href="lib-<slug>.css">` before bootstrap. Only that file loads in that iframe. So a dark theme of `ui-charts` never reaches a `ui-core` frame.
3. **Dependent styles.** A library's profile loads the styles of the documented libraries in its `dependsOn` first, then its own. `ui-forms` frames get the `ui-core` theme, as a real app would. `preview.styles` in `settings` replaces this list.
4. **Fonts and head.** Written per library to `generated/libraries/<slug>/head.json`. The boot code inserts them before `loadFonts()`.
5. **Providers and stubs.** One generated file per library. `main.ts` loads it with a dynamic `import()` from a generated map, then bootstraps.
6. **Zone.** Load `zone.js` when any library in the build needs it. Each library gets its own change detection provider (`provideZoneChangeDetection` or `provideZonelessChangeDetection`). A zoneless library runs correctly with zone.js present. Use `preview.split` (below) for a library that must be tested with no zone.js at all.
7. **Registry.** One registry. Key = site id. The iframe URL uses `?lib=<slug>&entry=<id>`, not the class name. Each library entry point gets a lazy namespace import (`() => import('@ng-nomads/ui-core/icons')`), so a page loads only its library.
8. **Automatic split.** Libraries that resolve a different `@angular/core` form a second preview group. Each group gets its own build: `preview/<group>/`. `preview.split: true` in `settings` forces a group of one. `neo-docs libraries` prints the groups.

---

## 7. Shell

### 7.1 Header and home

- **Library switcher** (more than one library). A button after the brand: library title and version. It opens a list: title, version, import path, component count. "All libraries" is first. Keys: the popup keys of `core/popup/`. A switch keeps the kind of view: a dashboard goes to the dashboard of the other library; a component page goes to the home of the other library.
- **Libraries home** (`#/`). One row per library: title, version, `npm i` line, entry points, counts, quality summary, link to its guides. Then the workspace guides. Then a small library dependency diagram (`ui-forms → ui-core`). It reuses `dashboard/diagram/`.
- **Library home** (`#/<slug>`). Today's home for that library.
- Breadcrumbs: "UI core › Buttons › Button". The library crumb opens the switcher.
- Title block: the import line uses `importFrom`. A secondary entry point shows its import path as plain code text. No pills (owner UI rules).

### 7.2 Components menu

- The menu shows the groups of the current library only, as today.
- The panel footer lists the other libraries with counts: "Also: UI forms 12 · UI charts 30". A click switches.
- When a library has more than one entry point with components, each entry row shows the sub-path as quiet text (`icons`).
- Phone sheet: the top row gets the library switcher.

### 7.3 Search

- One dialog for all libraries.
- New first facet: **Library** (check items with counts). Default: the current library only (owner decision, section 12). The reader adds other libraries or "All libraries" on demand.
- New facet: **Entry point**. Only when a library has more than one entry point with results.
- Each row shows the library title (quiet text) when the site has more than one library.
- Data: each library writes a small `search.js` (id, name, kind, selector, group, summary, entry point; about 5 % of `library.js`). The shell loads the small index of the current library when the search opens, and the index of another library only when the reader selects it in the Library facet. It loads a full `library.js` only when a page of that library opens. Today `library.js` of the trial is 1.87 MB, so loading three of them at start is not acceptable.
- The inventory search stays lazy, per library.

### 7.4 Dashboard

- `#/dashboard`: all-libraries overview. A table with one row per library: declarations, public share, undocumented, deprecated, unreferenced, lint errors, failed tests, coverage. Then the library dependency diagram. Then "Most used across libraries" from `relations.json`.
- `#/<slug>/dashboard/...`: today's views. Drill-down lists get an Entry point column when the library has more than one.
- Relation tree and composition diagram: a node from another library shows the library title as quiet text. It links to the item view of that library. "Used by" adds a section "Other libraries" from `relations.json`.
- Library map: per library. Cross-library bases (a `ui-forms` class that extends a `ui-core` class) show as dashed boxes with the library title.

---

## 8. CLI and CI

### 8.1 Commands

| Command | Change |
| --- | --- |
| `neo-docs libraries` | New. Prints the detected libraries, entry points, slugs, preview groups and skipped projects with reasons. Exit 1 on a config error. `--json` for tools. |
| `neo-docs build` | All libraries into one site. `--library <slug or package>` (repeatable) builds only those. `--split` writes one complete site per library to `<out>/<slug>/`. |
| `neo-docs dev` | All libraries. `--library` limits the watch and the extract, for a faster start. |
| `neo-docs check` | Checks per library, then workspace checks: slug collisions, reserved slugs, selector collisions across libraries, `include` patterns that match nothing. |
| `neo-docs init` | One library found: writes form A (today). More than one: writes form B with no library list. |
| `neo-docs mcp` | Reads `site.json`. Tools get an optional `library` argument. `list_components` returns site ids. |

### 8.2 Incremental work in dev

1. A changed file maps to its library (2.5). The config file restarts everything (today's rule).
2. The watch program is shared. A `.ts` change makes a new program with `oldProgram`, so unchanged files are not parsed again. This builds on the extraction performance work that is in progress.
3. Re-extract the owner library. Write its files only when the hash changes (today's rule).
4. Compute an **export hash** of the owner library: export names, kinds, selectors, inputs and outputs. When it changes, re-extract the libraries that depend on it (`dependsOn`, reverse). When it does not change, they keep their data.
5. Rewrite `site.json` and `relations.json` only when they change.
6. Preview: write only the generated files of that library. The one Angular dev server rebuilds only the changed chunks.
7. Dev events (`/__neo-docs/events`) carry site ids, so the open page of another library does not reload.

### 8.3 Output for hosting

```text
site/                              # one site (default)
  index.html  404.html  site.json
  ui-core/components/nn-button/index.html  ...
  ui-forms/...  ui-charts/...
  guides/getting-started/index.html
  assets/        # shell, hashed data files
  preview/       # one preview app (preview/<group>/ when split by Angular version)
  data/          # site.json, relations.json, libraries/<slug>/...

site/ (--split)                    # one site per library
  ui-core/   index.html  assets/  preview/  data/
  ui-forms/  ...
```

- One site is the default. It gives one search, one dashboard and working cross-library links.
- `--split` is for teams that publish each library to its own host. A cross-library link becomes `../<slug>/#/<id>`. `site.libraryUrls: { "<slug>": "https://..." }` replaces it with an absolute URL.
- One library: today's output, byte for byte.

### 8.4 Caching in CI

- Key per library: hash of its source files, its merged config block, the neo-docs version, the TypeScript and Angular versions, and the export hashes of its `dependsOn` libraries.
- Store: `.neo-docs/cache/<slug>/<key>/` (the library data folder). A hit copies the folder. A miss extracts. When any library misses, the program opens with the entry points of the missed libraries and their dependencies only.
- The preview build uses Angular's own `.angular/cache`. Cache that folder too.
- Example (GitHub Actions): cache `.neo-docs/cache` and `.angular/cache` with a key on the lockfile and `hashFiles('projects/**', 'libs/**', 'neo-docs.config.*')`.
- Same input, same bytes (today's rule). A cache hit must give the same bytes as a fresh extract. A check compares them on the fixture.

---

## 9. Performance

### 9.1 Measured on the trial (2026-12-10, one library, 143 components)

| Measure | Value |
| --- | --- |
| `loadProgram` (TypeScript program only) | 0.84 s, 877 files (382 library files, about 495 from `node_modules`) |
| Full extract (`extract/main.cjs`) | 2.3 s wall, 3.9 s CPU |
| Peak memory (RSS) of the full extract | 643 MB |
| Heap after the program only | 194 MB |
| Probe: one program over both trial entry points | 759 files, 373 library files, heap 189 MB |

### 9.2 One program for the workspace, or one per library

| | One program | One program per library |
| --- | --- | --- |
| `node_modules` types (Angular, CDK, Material, RxJS) | Parsed one time | Parsed N times |
| A library that uses another | Its sources are parsed one time | Parsed again in each dependent program (path mapping pulls them in) |
| Cross-library edges | Direct: one checker, one symbol for each declaration | Need a second pass that matches by module and name |
| Peak memory | Higher, one large program | Lower per process; N times when run in parallel |
| Incremental dev | One `oldProgram` | N `oldProgram`s |

**Recommendation: one program.** Fall back to one program per preview group when libraries use different TypeScript versions (the program needs one compiler). Add `extract.programs: "per-library"` as an escape hatch for a machine with little memory.

### 9.3 Estimate: 3 libraries × 200 components

Assumptions: a library of 200 components is about 1.4 × the trial (about 530 library files). The fixed part (Node start, `node_modules` types, markdown setup) is about 0.8 s and about 450 MB. The variable part is about 1.5 s and about 190 MB per 143 components.

| Plan | Wall time | Peak memory |
| --- | --- | --- |
| One program, all libraries | about 0.8 + 3 × 2.1 = **7 s** | about 450 + 3 × 270 = **1.3 GB** |
| One program per library, in sequence | about 3 × 2.9 = 9 s (more when libraries depend on each other) | about 0.7 GB |
| One program per library, in parallel | about 3 s | about 2.2 GB |

These are estimates. Phase 3 measures them on a generated workspace (the fixture with each library copied to 200 components). The default V8 heap limit on a 64-bit machine is 2 to 4 GB, so 1.3 GB fits. Phase 3 confirms it. The dev one-file change target stays below 1.5 s (PLAN 2.7), because only the owner library is extracted again.

---

## 10. Phased plan

Each step is small, has its own test, and leaves the trial site unchanged unless the step says so.

**Status (2026-12-10).** Phases 0 to 8 are done (phases 4 and 5: the shell side, section 13.2; phases 6 and 7: the preview, CLI and CI, section 13.3). Phase 8 (docs pages) is done. Section 13 lists where the code is different from this design, and why. Not done in phases 0 to 3:
- Phase 0 step 5: the preview paths come from the entry points, but the trial config still has its `library.tsconfigPaths` override (it now wins over the generated paths), so the trial preview was not built without it.
- Phase 3 step 5: no generated 3 × 200 workspace timing test. The 3-library fixture is measured instead (PERFORMANCE.md).
- A guide link to a guide of another library (`../ui-core/README.md`) is still reported as a broken link by the extractor. The shell has the library guide routes now (phase 4); the link rewrite in `extract/guides` is not done.

### Phase 0: one library, more than one entry point (fixes the `/icons` gap)

1. Use `library.entry` from the config. Read `package.json` from the library root, not from `sourceDir/../..`. Test: fixture `ui-charts` (`src/index.ts`) gives 3 public components.
2. Read every `ng-package.json` under the library root. Scan the files of every entry point folder. Read the public API of each entry point. Test: trial gives 99 more public declarations with `importFrom: '@ng-nomads/ui-kit/icons'`; fixture `IconComponent` has `importFrom: '@ng-nomads/ui-core/icons'`.
3. Ids for the same name in two entry points (4.2). Test: trial `NnSvgIcon` gives two entities.
4. Examples symbol table and code generator use `importFrom`. Test: an example that uses `ICON_NAMES` with no import line gets `import { ICON_NAMES } from '@ng-nomads/ui-core/icons'`, and the compile check passes.
5. Generate the preview `tsconfig.paths.json` from the entry points. `library.tsconfigPaths` becomes an optional override. Test: the trial preview builds with no `tsconfigPaths` in the config.
6. Secondary entry point guides (3.3). Test: trial `icons/icons.adr.md` is a guide.

### Phase 1: detection (read only, no output change)

1. `extract/workspace/`: read `angular.json`, `project.json`, workspaces, `ng-package.json`, tsconfig paths.
2. `neo-docs libraries` prints the result.
3. Tests: the three fixture workspaces against `expected.json`; the trial gives one library with two entry points.

### Phase 2: config

1. Read `workspace` and `libraries`. Map form A to one library.
2. Merge rules and placeholders (3.2). Validation with one sentence per error.
3. Tests: merge table cases; `library` plus `libraries` is an error; a reserved slug is an error; an unknown setting key is reported.

### Phase 3: extract many libraries

1. One program over all entry points, with the source paths of 2.4.
2. Per-library extract into `data/libraries/<slug>/`; `site.json`; one library writes today's layout.
3. Qualified ids for cross-library targets; `crossRefs`; `relations.json`; `reexports`; `alsoExportedFrom`.
4. Selector scope per library; the selector collision warning.
5. Tests: fixture golden JSON; the trial data is byte for byte the same as before, plus the Phase 0 additions; a timing and memory test on a generated 3 × 200 workspace.

### Phase 4: shell routes and switcher

1. Load `site.json`. `library-state.js` keeps one current library; other modules ask it, not `window.NEO_LIBRARY`.
2. Routes with the slug prefix; the old-link redirect and the chooser.
3. Library switcher, libraries home, breadcrumbs, Components menu footer, phone sheet.
4. `selectorPrefix` per library from `site.json`.
5. Tests: unit tests of the route parser; live-check suite `libraries/` on the fixture site (switch, deep link, old link, back button).

### Phase 5: search and dashboard

1. Per-library `search.js`; Library and Entry point facets.
2. All-libraries dashboard; cross-library nodes in the tree and diagrams; "Used by: other libraries".
3. Tests: facet counts on the fixture; `nn-button` shows one search result and "Also exported from `@ng-nomads/ui-forms`".

### Phase 6: preview

1. Per-library profiles: style bundles, head, fonts, providers, stubs, change detection.
2. `?lib=&entry=<site id>`; lazy namespace per entry point.
3. Preview groups by Angular version.
4. Tests: live check that a `ui-core` frame has no `--nn-chart-surface`; a `ui-charts` frame has it; `ui-forms` text field renders the `ui-core` button; both `BadgeComponent` pages render their own class.

### Phase 7: CLI and CI

1. `--library`, `--split`, `site.libraryUrls`.
2. Dev: owner-library extract, export hash, dependent re-extract, events with site ids.
3. CI cache per library.
4. Tests: `--split` output has working relative links; a cache hit gives the same bytes; one save in `ui-core` re-extracts `ui-forms` only when the export hash changes.

### Phase 8: docs (done, 2026-12-10)

1. PLAN sections 3.2, 3.5, 4 (remove "One config file per library"), 7.2, 8.1, 8.4; CONTRIBUTING "Where to change what".
2. A short "Monorepos" page for library teams: `docs/monorepos.md`. The root `README.md` lists all commands.

### 10.1 Test fixtures

Built in the scratchpad: `/private/tmp/claude-501/s/499706690779/scratchpad/multi-library/`. Move it to `prototype/tools/extract/fixtures/multi-library/`. 73 small files. Each workspace compiles with the trial `node_modules` (the existing fixture rule: `paths['*']` to the repo `node_modules`).

| Folder | Shape | What it tests |
| --- | --- | --- |
| `angular-cli/` | `angular.json` with 3 library projects and 1 app; root `tsconfig.json` with source paths | Detection from `angular.json`; app skipped; `ui-core` with secondary entry points `icons` (a component, a type, a constant) and `testing` (a class, no component); `ui-forms` uses `nn-button` and `nn-icon` of `ui-core` in its template and `Tone` as an input type (cross-library edges); `ui-forms` re-exports `ButtonComponent`; `ui-charts` has `lib.entryFile: src/index.ts`, its own dark theme (`src/styles/theme.scss`), a `BadgeComponent` with the same class name as `ui-core`, and `nn-label` with the same selector as `ui-forms`; a spec file that must not be read; workspace guides (`README.md`, `docs/getting-started.md`) and one README per library |
| `nx/` | `nx.json`, `project.json` per project, `tsconfig.base.json` paths to `src/index.ts` | Detection from `project.json`; `nx-core` with a secondary entry point; `nx-forms` uses `nx-chip`; `nx-utils` (`@nx/js:tsc`, no `ng-package.json`) skipped; app `shop` skipped |
| `workspaces/` | root `package.json` `workspaces` and `pnpm-workspace.yaml`; no tsconfig paths | Detection from workspaces; `pkg-table` uses `pkg-card` of `pkg-core` through generated source paths; `apps/site` skipped |
| `expected.json` | - | The expected libraries, entry points, ids, `importFrom`, cross-library edges, warnings and guides for each workspace |

The reference probe `/private/tmp/claude-501/s/499706690779/scratchpad/probe/discover-libraries.cjs` implements sections 2.2 to 2.5 and 5.4 in about 120 lines. It runs on all three fixtures and on the trial. It is a design check, not product code.

### 10.2 Files that change

| Area | Files |
| --- | --- |
| Config | `preview/tools/read-config.cjs` (form A, `workspace`, `libraries`, merge); new `prototype/tools/config/` (merge, placeholders, validation) |
| Detection (new) | `prototype/tools/extract/workspace/` (read-angular-json, read-project-json, read-workspaces, read-ng-package, entry-points, tsconfig-paths, file-owner) |
| Extract | `extract/main.cjs`, `run-extract.cjs`, `extract-library.cjs`, `program/load-program.cjs`, `program/read-public-api.cjs`, `build-entry.cjs`, `write-library.cjs`, `finish-entries.cjs`, `select/component-filter.cjs`, `groups/map-folders.cjs`, `guides/` (`guides-config`, `select-guides`, `build-guides`, `guide-links`, `write-guides`), `examples/resolve/` (`selector-index`, `typescript-scope`, `resolve-example`), `examples/examples-step.cjs`, `types/type-imports.cjs` |
| Inventory | `inventory/build-inventory.cjs`, `declarations/find-declarations.cjs`, `declarations/assign-ids.cjs`, `declarations/describe-record.cjs`, `relations/resolve-target.cjs`, `relations/read-relations.cjs`, `write-inventory.cjs`; new `inventory/cross-library/` (cross refs, `relations.json`) |
| Preview tools | `preview/tools/prepare-build.cjs`, `generate/write-hooks.cjs`, `generate/write-registry.cjs`, `generate/write-render-helps.cjs`, `generate/write-sidecars.cjs`, `generate/write-examples.cjs`, `build-preview.cjs`, `preview/angular.json` (style bundles), `read-quality-config.cjs` |
| Preview app | `preview/src/main.ts`, `src/boot/` (new `load-library-profile.ts`), `src/app/registry/find-entry.ts`, `preview-entry.ts`, `src/app/preview.config.ts` |
| Quality | `prototype/tools/quality/run/detect-runners.cjs` (project per library), `quality/report/write-quality-data.cjs` |
| CLI | `cli/neo-docs.cjs` (`libraries`, `--library`, `--split`), `cli/library-steps.cjs`, `cli/dev/start-dev.cjs`, `cli/dev/watch/watch-sources.cjs`, `cli/dev/server/dev-events.cjs`, `cli/site-build/build-site.cjs`, `lazy-data.cjs`, `guides-build.cjs` |
| Checks | `checks/check-docs.cjs`, `checks/compile-check/` (paths per entry point), new `checks/live-checks/libraries/` |
| Shell | `js/core/library-state.js`, `js/core/site-config.js`, `js/main.js`, `js/shell/app.js`, `js/shell/page-routes.js`, `js/navigation/` (`model/`, `menu/`, `crumbs/`), `js/search/` (`facets/`, `search-rank.js`, `inventory-search.js`), `js/dashboard/` (`dashboard-page.js`, `inventory/`, `tree/`, `views/`, `map/`), `js/guides/guide-route.js`, `js/stage/live/live-session.js` (`?lib=&entry=`), `js/code-generator/` (`importFrom`, aliases), `js/page/` (title block), `js/types.d.ts`; new `js/libraries/` (switcher, home) and CSS `css/libraries/` |
| Docs | `docs/PLAN.md`, `CONTRIBUTING.md`, `trial/neo-docs.config.json` (remove `tsconfigPaths` after Phase 0 step 5) |

---

## 11. Compliance checklist

### 11.1 What we follow

| Convention | Source | How neo-docs follows it |
| --- | --- | --- |
| One public API file per entry point | APF | Read the exports of each entry file. Only exported symbols get an import line (C5). |
| `ng-package.json` `lib.entryFile` names the entry file | ng-packagr | Read it. Default `src/public-api.ts` only when the key is missing. Never guess. |
| `ngPackage` key in `package.json` | ng-packagr | Same as `ng-package.json`. |
| Secondary entry point = a folder with `ng-package.json` under the package root | ng-packagr / APF | Walk the library root (2.3). |
| Secondary import path = package name + folder path | ng-packagr / APF | `importFrom` uses it. Never a deep file path. |
| `exports` in the built `package.json` (`types`, `default` per subpath) | APF | With `source: 'dist'`, resolve entry points through `exports`. Read the source `exports` for `sass` and `styles` subpaths, to suggest preview styles. |
| Secondary entry points import the primary by package name, not by a relative path | APF | The program resolves both through the generated paths. `neo-docs check` warns about a relative import across entry point folders (ng-packagr rejects it). |
| `projectType: "library"` / `"application"` | Angular CLI, Nx | Libraries only. Apps are skipped. |
| `architect.build.options.project` and `tsConfig` | Angular CLI | Read the ng-package file and the tsconfig from them. |
| `prefix` of a project | Angular CLI | Becomes the library `selectorPrefix`. |
| `tsconfig` `paths` and `extends` | TypeScript, Nx `tsconfig.base.json` | Read with TypeScript's own parser. Source paths for entry points win. |
| `lint` and `test` targets per project | Angular CLI, Nx | Quality runners per library (PLAN 4.y). |
| Peer and normal dependencies between packages | npm | `dependsOn` for rebuild order, selector scope and preview styles. |

### 11.2 What we do not support, and why

| Not supported | Why |
| --- | --- |
| Packages not built by ng-packagr (`@nx/js:tsc`, plain `tsc`, Vite library mode) | They are not Angular packages. They have no APF entry points. Add one by hand with `settings.<name>.root` and `entry` when its types are wanted. |
| More than one Angular major in one preview build | Angular has one runtime per app. We split into preview groups instead (6.2). |
| More than one TypeScript version in one program | The checker is one compiler. We open one program per group. |
| Libraries outside the workspace root (`file:../other-repo`) | The watch, the cache and the routes need one root. Use a second config or a second site. |
| Wildcard code subpaths in `exports` (`"./*": "./dist/*.js"`) | Not APF. There is no list of entry points to read. |
| Bazel `rules_angular`, custom builders with no `ng-package.json` | No standard file says where the entry points are. Use the manual form. |
| Deep imports as import lines | Not public API. Today's rule C5 stays. |
| Running Nx or the Angular CLI to find projects | It adds a runtime dependency and a slow start. The files are enough. |
| A secondary entry point as its own library (own switcher entry, own version) | APF ships them in one package with one version. They are a facet and a sub-path, not a library. |
| Module Federation remotes | They are apps. |

---

## 12. Owner decisions (2026-12-10)

1. **Search scope:** search covers the current library only, by default. The default library is the first one in `libraries.order` (else the first found). The reader can widen the search to other libraries on demand, with the Library facet ("All libraries" or a named library). The search loads the index of another library only when the reader asks for it.
2. **Re-exported components:** they do not show in the menu of the library that re-exports them. The page of the original component says "Also exported from …". (Proposed default; the owner did not object.)
3. **`--split` sites:** links between libraries are relative (`../<slug>/`). There is no `site.libraryUrls` setting in v1.

## 13. Implementation notes: changes from this design (2026-12-10)

Code: `prototype/tools/extract/workspace/` (detection), `prototype/tools/config/` (forms, merge, validation), `prototype/tools/extract/site/` (one program, site index, links, dev session), `prototype/tools/cli/libraries/` (`neo-docs libraries`). Tests: `workspace/workspace.test.cjs`, `config/library-plan.test.cjs`, `program/entry-points.test.cjs`, `site/site.test.cjs`, `site/site-session.test.cjs`, on the fixtures in `extract/fixtures/multi-library/` (about 1 s together).

1. **No `site.json` with one library.** Form A, and form B or C that finds one library, write today's layout and nothing more. Why: the single-library output and the static build must stay byte for byte the same (except the phase 0 additions).
2. **Optional fields only when they mean something.** `entryPoint` is set only for a secondary entry point (the primary is the default). `alsoExportedFrom` only when it is not empty. A pipe gets `importFrom` and `entryPoint` only for a secondary entry point. Why: the existing entries of the trial do not change.
3. **Default-library mirror instead of a shell loader.** With more than one library, the first library is also written to `data/library.js` and `data/inventory.js` (and the `.json` files). Today's shell, preview and build load it with no change. `site.js` sets `window.NEO_SITE`; the shell does not read it yet (phase 4).
4. **`detectedFrom` values.** `config`, `angular.json`, `project.json`, `package.json workspaces`, `pnpm-workspace.yaml`, `ng-package.json`.
5. **Top-level `guides` is not inherited by the libraries.** It selects the workspace guides. Each library has its own guide rules (default: `README.md`, `CHANGELOG.md`, `docs/**/*.md` of its root, and the root `*.md` files of each secondary entry point). Why: one workspace guide would show in every library.
6. **Paths of a secondary entry point.** An entity `path` is relative to the library `sourceDir`, so a file of `icons/` starts with `../`. A component in a secondary entry point gets the entry point sub path (`icons`) as its tree category.
7. **Form A keeps today's program options** and adds only the paths of the entry points. Forms B and C also read the workspace `tsconfig.json` paths.
8. **`dependsOn`** comes from `package.json` dependencies and peer dependencies, and also from the bare imports of the source files of each library. It orders the extract and the re-extract of dependents.
9. **Ids of the same name in two entry points.** Primary entry point declarations get ids first. A secondary collision gets `-<subPath>` (`interface:nn-svg-icon-icons`), then the file slug, then a counter.
10. **The dev worker keeps the library plan** (it walks the folders for `ng-package.json`, about 5 ms). It reads it again when the config text changes or a saved file is an `ng-package.json`, `package.json`, `angular.json`, `project.json` or `pnpm-workspace.yaml`.
11. **Preview groups** are built (phase 6, section 13.3). `search.js` per library and the routes are done (13.2).

### 13.2 Shell (phases 4 and 5)

Code: `prototype/js/libraries/` (boot, site routes, switcher, home and site dashboard, search scope, cross-library relations), `prototype/js/core/site-scope.js`, `prototype/css/libraries/libraries.css`. Data: `extract/site/site-search.cjs` (`search.js` per library), `relations.json` with `nodes`, `stats.health` per library in `site.json`. Test site: `trial-multi/neo-docs.config.json` (`npm run dev:multi`, :8890). Tests: `libraries/site/site-routes.test.mjs`, `libraries/search/search-scope.test.mjs`; live suite `multi-library` (own server on a free port, 22 checks).

1. **The shell loader replaces the mirror for the shell.** On a site with more than one library, `data/library.js` is the site index (`window.NEO_SITE`, the same text as `site.js`). Before the shell starts, `libraries/boot/boot-library.js` loads `data/libraries/<slug>/library.js` for the address. The `.json` mirrors of the default library (`library.json`, `inventory.json`) are still written, because the preview build and the quality tools read them; they can be removed when those tools read `site.json` (phases 6 and 7, other owner).
2. **A switch to another library loads the page again** (the address already has the new slug). Why: one library in memory, the per-library state (selector prefix, maps, guides cache, inventory) needs no reset, and the load stays lazy. Same-library links do not reload.
3. **Site pages keep the last library of the tab** (`sessionStorage`), else the default (first) library. The header then shows "All libraries".
4. **Old links.** `#/<id>/...` with no slug loads the small `search.js` of each library. One match: `replaceState` to the new address. More than one: a chooser page. A dashboard list or pattern page with no entry: the default library.
5. **Search scope.** Empty Library filter = the library on screen, so "Clear filters" gives the default back. "All libraries" and a named library exclude each other. The count of a library whose index is not loaded comes from `site.json` stats. The Entry point filter also shows on a one-library site when results come from more than one entry point (the trial `/icons`).
6. **Entry point text is quiet text, not a new column**: the page head shows the import path for a secondary entry point (and for every entry on a multi-library site), the item page names the entry point and "also from" the re-exports, search rows end with `/icons` when the group path does not already name it.
7. **No quality columns in the all-libraries table.** There is no quality data per library in `site.json` yet. The table shows declarations, public share, undocumented, deprecated, unreferenced and the use from other libraries.
8. **The dev server of the test site needs `--site` and `--shell-only`** (the CLI is phase 7). The fixture gets a git-ignored `node_modules` link to the trial library modules (`multi-site.cjs`).
9. **Data gaps seen on the fixture (not shell):** a JSDoc summary with `@ng-nomads/...` in the text is cut at the `@` (read as a tag); see the icon and text-field summaries.

### 13.3 Preview, CLI and CI (phases 6 and 7)

Code: `preview/tools/profiles/` (preview groups, library profiles, fonts, generated hooks, registry of all libraries), `preview/tools/workspace/` (a preview workspace per config and group, prepare, build), `preview/src/libraries/` (`?lib` and the profile start; imported only by the generated files of a multi-library preview), `prototype/tools/config/library-filter.cjs` (`--library`), `prototype/tools/cli/site-build/libraries/` (hashed library files, `--split`, `--cache`), `prototype/tools/cli/libraries/changed-libraries.cjs` (`--changed`). Tests: `profiles/profiles.test.cjs`, `config/library-filter.test.cjs`, `cli/libraries/changed-libraries.test.cjs`, `cli/site-build/libraries/libraries.test.cjs`. Live suite `multi-library builds` (`checks/live-checks/library-builds/`, 20 checks: one site, `--split`, `--cache`, two preview groups, frames in a sandboxed iframe).

1. **No lazy chunks in the preview.** The preview is one inlined document (inline-scripts refuses `chunk-*.js`), so "lazy namespace per entry point" is not used. Every library of a group is in the one bundle; `?lib=<slug>` selects the profile, the registry entries, the providers and the stubs at run time. The registry, render helps and examples are written per library and selected by `lib`. Cost on the fixture: none to see (the preview build is 1.4 s).
2. **Style isolation by style bundles, not by build.** Each library gets an Angular style bundle `lib-<slug>` (`inject: false`, hashed in the static build). `generated/zone.ts` adds the `<link>` of the library of the frame, its fonts, head HTML and canvas variables before the app starts; an app initializer waits for the styles. The `ui-charts` dark theme is not in a `ui-core` frame (live check).
3. **The styles of the libraries a library uses come first** (`dependsOn`, in order, once each), then its own. `ui-forms` frames get the `ui-core` theme. Opt out: `preview.dependencyStyles: false` in the library settings.
4. **Providers and stubs are static imports per library** (`libraries/providers-<n>.ts`), selected by `lib`. Zone or zoneless is per library: the zone is loaded when one library of the group needs it, and a zoneless library runs with zoneless change detection.
5. **Preview groups.** A group is the libraries that resolve the same `@angular/core` (real path of its `package.json`, from the library root, else from the modules folder). The default group builds to `preview/`; another group to `preview/<first slug>/`. `preview.split: true` in the settings of a library forces a group of its own. `site.json` `libraries[].preview` gives the folder of each library.
6. **A preview workspace per config.** Form A keeps `preview/` (the trial preview bytes do not change). Forms B and C build in `preview/.cache/workspaces/<config folder>-<hash>[-split-<slug>][-<group>]/` (a copy of `preview/src`, its own `generated/`, `angular.json`, `tsconfig.json` and a `node_modules` link). So a second config never writes the preview inputs of the main dev server.
7. **New config key `workspace.modules`**: the folder whose `node_modules` gives Angular and TypeScript, when the workspace has none (the fixtures). Default: the workspace root.
8. **The data contract for the shell.** Frame URL: `<library.preview>index.html?lib=<slug>&entry=<id>`. In the static build, `site.json` `libraries[].fileUrls` has the hashed URL of each `files` value, and `site.js` / `data/library.js` have the hashed URLs in `files` (`assets/libraries/<slug>/...`; `dataUrl` uses an `assets/` URL as it is). A `--split` site has `split: true`, one library (its files in the data root, `preview: 'preview/'`) and `otherLibraries: [{ slug, name, version, title, url: '../<slug>/' }]`.
9. **`--split`** extracts once (all libraries, so the cross-library edges are known), then builds one site per library in `<out>/<slug>/` with the data of that library in the one-library layout and a preview of that library (and the styles of the libraries it uses). `relations.json` keeps the edges from or to that library; an edge to another library is a link `../<slug>/#/...`.
10. **`--cache <dir>` keeps whole built sites, not extract data.** A key hashes the neo-docs code, the TypeScript and Angular versions and the config text; a one-site key also the `--library` values and the files of the workspace; a split key the files of the library root (a split site does not depend on `--library`). A split key also has the keys of the libraries it uses (a `ui-core` change rebuilds `ui-forms`) and the list of all libraries (the switcher links). A hit copies the folder: the same bytes as a fresh build. Why not a data cache: the extract of all libraries is 0.6 s; the Angular build is the cost.
11. **`neo-docs libraries --changed <git ref>`** prints the libraries that a change needs (the changed ones and the ones that use them). A change in a workspace file (lockfile, `angular.json`, `tsconfig*.json`, the config) changes all of them. CI example: `docs/dev/ci/github-actions-multi-library.yml`.
12. **The default-library mirror stays for tools.** The shell reads `site.js` now (`libraries/boot/boot-library.js`), so the mirror is not needed by the shell. `data/library.json` and `inventory.json` are still written: the one-library preview and the quality tools read them. The multi-library preview reads `data/libraries/<slug>/` itself.
13. **Not done:** the phase 7 test "a save in `ui-core` re-extracts `ui-forms` only when the export hash changes" is the phase 3 dev session test (`site/site-session.test.cjs`); there is no `site.libraryUrls` (owner decision 12.3). A preview group with another Angular version is tested with a fake `@angular/core` install (unit test), not with a second real Angular build.
