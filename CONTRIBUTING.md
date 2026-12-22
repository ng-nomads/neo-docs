# Contributing to neo-docs

neo-docs makes a docs site for an Angular library: the API, a stage with the live component and
notes around it, examples, a playground, and a link for AI assistants. Plain JavaScript and Node.
No install of its own: it uses the Angular, esbuild and TypeScript in the library's `node_modules`.

## Start

You need Node 22 or later, and a library with `npm install` done.

```sh
npm run dev       # the site on http://localhost:8888/, rebuilds on every save
npm run dev:multi # the multi-library test site (trial-multi/, 3 fixture libraries) on http://localhost:8890/
npm test          # unit tests (node --test: tools *.test.cjs, shell *.test.mjs), a few seconds
npm run check     # the docs check: examples, imports, compile
npm run build     # the static site in ./site (same input, same bytes)
npm run types     # type check of the shell (JSDoc + // @ts-check, no build step)
npm run checks    # every live check in a browser (needs `npm run dev` and the library Storybook on :6006;
                  # the quality suite starts its own dev server on :8897 with a scratch copy of the library,
                  # the multi-library suite its own dev server for trial-multi/ on a free port)
```

The library comes from the config: `--config <file>`, else `NEO_DOCS_CONFIG`, else
`neo-docs.config.json`. No tool names a library path in its code.

## Make a local trial config

The `trial/` folder is git-ignored. Put your own config there. Use any Angular library on your disk:

```json
{
  "library": {
    "root": "../my-library",
    "entry": "projects/ui-kit/src/public-api.ts",
    "sourceDir": "projects/ui-kit/src/lib",
    "importName": "@ng-nomads/ui-kit"
  }
}
```

Save it as `trial/neo-docs.config.json`, then run `npm run dev`. A few tests and the live checks read the trial library and take its names (component prefix, package name) from its data. Without `trial/`, those tests skip. `trial-multi/` is a test site with fixture libraries and is in git.

## Where to change what

Read `prototype/js/main.js` first: it is the one entry of the page and shows what starts.

| I want to change... | Look in |
| --- | --- |
| A note control (text box, switch, list) on the stage | `prototype/js/stage/notes/` (`note-controls.js`, `select-list.js`), CSS in `prototype/css/stage/note-controls.css` |
| Which inputs a note groups | `prototype/js/stage/notes/anatomy-groups.js` |
| A stage layer (box model, slots, captions, canvas) | `prototype/js/stage/layers/`, CSS in `prototype/css/stage/layers.css` |
| The wires between notes and the component | `prototype/js/stage/wires/`: `wires.js` (draw, start side, saved wire settings), `wire-route.js` (tip edge, route around the component; code in `route/`), `wire-curve.js` (hand-drawn curve, bend), `wire-anchor.js` (saved tip anchors: edge + fraction) |
| The live preview frame and its messages | `prototype/js/stage/live/`; the preview app itself is `preview/src/app/` |
| The mocks shown when the preview does not load | `prototype/js/stage/mocks/` |
| Saved note positions and arrows / the layout editor (dev only) | `prototype/js/stage/note-layout/`, `prototype/js/stage/layout-edit/` (arrow handles in `layout-edit/wire-edit/`); the file shape and checks in `preview/tools/generate/layout-file.cjs` |
| A page section (header, API table, docs) | `prototype/js/page/`, CSS in `prototype/css/page/` |
| The code viewer or the generated code | `prototype/js/code-viewer/` (display), `prototype/js/code-generator/` (the code) |
| Examples, variant grid, pattern pages | `prototype/js/examples/`, CSS in `prototype/css/examples/` |
| Presentation mode | `prototype/js/present/` |
| The header menu (groups, entries), the breadcrumbs with the sibling switcher | `prototype/js/navigation/` (`model/`, `menu/`, `crumbs/`), CSS in `prototype/css/navigation/`; popups (open, close, keys) in `prototype/js/core/popup/` |
| Search and its filters | `prototype/js/search/` (`facets/` for Kind, Group, Access, Status, Quality; Library and Entry point in `prototype/js/libraries/search/`; `inventory-search.js` for the declarations from the inventory); entry kinds in `prototype/js/core/entry-kinds.js` |
| Theme: the viewer menu | `prototype/js/shell/theme/`; the config `site.theme`, presets and seed tokens in `prototype/tools/theme/` (see `docs/theming.md`) |
| The Dashboard pages (overview, drill-down list, item view, library map) | `prototype/js/dashboard/` (`views/`; routes `#/dashboard`, `#/dashboard/<kind>`, `#/dashboard/item/<id>`, `#/dashboard/map`), CSS in `prototype/css/dashboard/`; config `site.dashboard` in `prototype/tools/site-options/` |
| The diagrams (class diagram, composition diagram, library map) | `prototype/js/dashboard/diagram/` (shared SVG parts, open state, "Diagram \| Tree" switch), `heritage/`, `composition/`, `map/`; CSS `prototype/css/dashboard/diagram.css`, `map.css` |
| The relation tree (item view, "Technical implementation details" on a component page) | `prototype/js/dashboard/tree/` (model `relation-tree.js`, keys `tree-keys.js`), the inventory index and lazy load in `prototype/js/dashboard/inventory/`, the page section in `prototype/js/page/technical-section.js` |
| How the tree is grouped (tag, story title, folder, `order`) | Config `groups` in `preview/tools/read-groups-config.cjs`; the path per entry in `prototype/tools/extract/groups/` (tag, precedence, common root) and `extract/stories/read-story-title.cjs`; the menu model in `prototype/js/navigation/model/` (`group-model.js`, `group-path.js`, `nav-model.js`); check in `checks/live-checks/groups/` |
| Guides (README, CONTRIBUTING, `docs/`) and Mermaid diagrams | Config `guides` and the extract in `prototype/tools/extract/guides/` (select, titles and groups, links, images); build in `cli/site-build/guides-build.cjs` and `mermaid-chunk.cjs`; shell in `prototype/js/guides/` (routes `#/guides`, `#/guides/<slug>`, menu, views) and `prototype/js/mermaid/`; CSS in `prototype/css/guides/` and `css/page/markdown-diagram.css`; check in `checks/live-checks/guides/` |
| More than one library: the boot loader, `#/<slug>/...` routes and old links, the switcher, the libraries home and the all-libraries dashboard, the Library and Entry point search filters, links between libraries | `prototype/js/libraries/` (`boot/`, `site/`, `switcher/`, `home/`, `search/`, `relations/`), the site helpers in `prototype/js/core/site-scope.js`, CSS in `prototype/css/libraries/`; design `docs/MULTI-LIBRARY.md` 7 and 13.2; test site `trial-multi/` (`npm run dev:multi`, :8890); check in `checks/live-checks/multi-library/` |
| Site values (default page, categories, prefix) | `prototype/js/core/site-config.js` |
| Colours and spacing | `prototype/css/shell/tokens.css` |
| A CLI command (`dev`, `build`, `check`, `libraries`) | `prototype/tools/cli/neo-docs.cjs`, then `cli/dev/`, `cli/site-build/` or `cli/libraries/` |
| More than one library in the preview (profiles, `?lib`, style bundles, preview groups) | `preview/tools/profiles/` (groups, profiles, fonts, generated hooks, registry), `preview/tools/workspace/` (a workspace per config and group), `preview/src/libraries/` (the run-time side); check in `checks/live-checks/library-builds/` |
| `build --library`, `--split`, `--cache`; `libraries --changed` | `prototype/tools/config/library-filter.cjs`, `cli/site-build/libraries/` (hashed library files, split sites, cache keys), `cli/libraries/changed-libraries.cjs`; CI example `docs/dev/ci/github-actions-multi-library.yml` |
| How libraries and entry points are found (angular.json, Nx, workspaces, `ng-package.json`, slugs, file owner, program paths) | `prototype/tools/extract/workspace/`; tests on `extract/fixtures/multi-library/` (`expected.json`) |
| The config forms `library` and `libraries` (include, exclude, order, settings, merge, errors) | `prototype/tools/config/` (`library-plan.cjs` is the entry); docs/MULTI-LIBRARY.md 3 |
| More than one library: one program, site index, cross-library edges, re-exports, dev re-extract | `prototype/tools/extract/site/` (`run-site.cjs`, `write-site.cjs`, `site-session.cjs`); the public API of each entry point in `extract/program/read-public-api.cjs` |
| What the dev server serves or watches | `prototype/tools/cli/dev/server/`, `prototype/tools/cli/dev/watch/` |
| The extract worker of `neo-docs dev` (kept program, kept parses) | `prototype/tools/extract/session/` |
| Time and memory: the phase table, the bench, the budgets | `prototype/tools/profile/`, `docs/PERFORMANCE.md` (`NEO_DOCS_PROFILE=1`, `npm run bench`) |
| The files for AI tools (`llms.txt`, `llms-full.txt`, `llms/`) | `prototype/tools/llms/` (`llms-files.cjs` is the entry); the switch is `site-options/llms-option.cjs`, the user docs are `docs/llms.md`; the example comes from `prototype/js/code-generator/` |
| What is read from the library | `prototype/tools/extract/` (`main.cjs` is the entry) |
| The library inventory (every declaration, its kind, the relation graph, the dashboard counts) | `prototype/tools/extract/inventory/`: `declarations/` (find, kind, record, ids), `relations/` (edges, template use, package scope); lazy file in the build: `cli/site-build/lazy-data.cjs`; schema in `docs/PLAN.md` 3.5 |
| Sample values from types, from the template (`any` inputs) and from stories | `prototype/tools/extract/types/type-sample.cjs`, `types/template-sample.cjs`, `extract/stories/` |
| Parents, structural directives, injected data (render helps) | `prototype/tools/extract/render-needs/`; the generated hosts in `preview/tools/generate/write-render-helps.cjs`; the preview side in `preview/src/app/render/render-helps.ts` |
| The error card text (reason, fix, snippet) | `preview/src/app/report/explain-error.ts`; the shell retry with samples in `prototype/js/stage/live/rescue-values.js` |
| Which components the docs show (include, exclude, publicOnly) | `prototype/tools/extract/select/component-filter.cjs` |
| A config option | `preview/tools/read-config.cjs` (all options are read here), then the step that uses it |
| Lint, tests, coverage, format on save (the `quality` option) | `prototype/tools/quality/`: `run/` (session, runner detection, cache), `lint/`, `tests/` (delta selection, report readers), `coverage/` (merge), `format/` (loop guard), `report/` (file to component, data files); dev wiring in `prototype/tools/cli/dev/dev-quality.cjs` |
| The Quality line and its details on the page, the menu marker | `prototype/js/quality/`, CSS in `prototype/css/page/quality.css`; the marker in `prototype/js/quality/quality-mark.js` |
| A check | `prototype/tools/checks/`: `check-docs.cjs`, `compile-check/`, `live-checks/` (one folder per suite, listed in `run-all.cjs`; `sweep/` opens every entry and keeps the render baseline) |

Rules of the code: one feature per folder, at most 8 source files per folder, 100 to 200 lines per
file, short functions, plain names (no `data`, `item`, `util`, no short forms). The shell modules
use `import`/`export` and JSDoc types; shared types are in `prototype/js/types.d.ts`.
`prototype/css/app.css` only imports the other CSS files, in cascade order: keep that order.

Generated files are not source: `prototype/data/`, `prototype/preview/`, `preview/generated/`,
`.cache/`, `site/` (see `.gitignore`). Do not edit them.

## Open a pull request

- [ ] One topic per PR. No behaviour change in a move or rename.
- [ ] `npm test` passes.
- [ ] `npm run types` prints no errors.
- [ ] `npm run check` passes.
- [ ] For a change to the page, the stage or the preview: `npm run checks` passes (all 18 suites; the multi-library suite starts its own server).
- [ ] The code-standards checker passes on the folders you changed.
- [ ] No library name or path in tool code; new values go in the config.
- [ ] No dev-only code in the build: `npm run build` fails when it finds some.
- [ ] Docs that name a path you moved are updated (`docs/`, `preview/README.md`).

## Release

A tag publishes a release. `.github/workflows/release.yml` checks that the tag and `package.json` agree, runs the tests and the type check, publishes to npm with provenance and creates the GitHub release with the package file.

```sh
npm version 0.4.0          # changes package.json and makes the tag v0.4.0
git push --follow-tags
```

The npm publish uses trusted publishing. Set it once on npmjs.com: the package settings, **Trusted publisher**, GitHub Actions, organization `ng-nomads`, repository `neo-docs`, workflow `release.yml`. Without it, add an npm automation token as the repo secret `NPM_TOKEN`.
