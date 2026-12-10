# Restructure plan (audit 2026-12-08)

The source of this plan is a code-standards audit. The paths are relative to `the repo root`.

## Violations found
- **Folders with more than 8 source files:**
  - `prototype/js/stage` (9)
  - `preview/src/app/measure` (10)
  - `prototype/tools/cli/dev` (9)
- **CSS:** 9 CSS files sit flat at the root of `prototype/`. Two of them are over the size limit: `page.css` (253 lines) and `app.css` (245 lines).
- **The checker skips every path part named `build` or `out`.** So it never checked `tools/cli/build` or `extract/examples/build`. Rename both folders so the checker sees them.
- **27 WARN:**
  - vague names (`data`, `item`, `info`, `handler`);
  - the `ts` abbreviation (in `ts-scope.cjs` and `read-ts-names.cjs`);
  - a 75-line function in `extract/examples/resolve/read-template-usage.cjs:31`;
  - `r` and `pt` in `stage/wires.js`.
- **Stale comment:** in `js/code/usage-model.js:3`, the comment names files that do not exist.
- **Hard-coded library path:** `../my-library` is hard-coded in `shots.cjs`, `compile-examples.cjs`, `run-compile-check.cjs`, `run-extract.cjs`, `live-browser.cjs` and 4 tests. Read it from the config instead.
- **Build output inside the source:** `tools/compile-check/out*` and `tools/live-checks/out`. Move it to a git-ignored `.cache`.

## Target tree
```
prototype/
  index.html
  css/
    app.css                (imports only, in the old cascade order)
    shell/  tokens base header layout narrow toast ai-dialog
    search/ search          tree/ tree
    page/   page-layout api-table docs-section page-narrow
    code-viewer/ code-view   playground/ playground
    stage/  stage mocks live layers(was canvas.css) note-controls (+ layout-edit if shipped css)
    present/ present         examples/ examples
  js/
    core/           site-config dom library-state copy-text
    code-generator/ code-names input-bindings content-imports usage-model print-usage
    code-viewer/    code-tint code-section
    page/           page-head api-section docs-section
    playground/     playground
    examples/       example-frames example-code example-sections pattern-page
    present/        present-steps present-keys present-mode
    search/         search
    tree/           tree tree-examples
    shell/          ai-dialog nav-and-theme page-events app
    stage/          stage part-box sample-picker
      notes/        anatomy-groups note-controls(was controls.js) select-list
      wires/        wire-route wires
      live/ layers/ (unchanged)
      mocks/        presets project-content text-input-mock button-mock placeholder-mock text-input-events patch-field
      note-layout/  (shipped)       layout-edit/ (dev only, injected by the dev server)
  tools/
    cli/ neo-docs.cjs library-steps.cjs
      dev/ start-dev.cjs  client/  server/(site-server dev-events layout-endpoint)  watch/(watch-sources preview-watch output-ready build-errors)
      site-build/ (was build/) build-site bundle-shell hashed-file shell-fonts
    extract/ ... examples/ examples-step.cjs  assemble/(was build/) generate/ markdown/ resolve/
      ts-scope.cjs -> typescript-scope.cjs, read-ts-names.cjs -> read-typescript-names.cjs
    checks/
      check-docs.cjs
      compile-check/
      live-checks/ run-all.cjs live-browser.cjs
        pages/ check-examples check-present check-text-input; sweep/ sweep-entries run-sweep-check
        screenshots/ compare-storybook contact-sheet take-shots(was tools/shots.cjs)
        parity/ icon-font/ dev-reload/ static-build/ layout-edit/
preview/src/app/measure/ report-loop pointer-report size-watch
  parts/ part-rects generic-parts visible-box box-model
  slots/ slot-rects slot-axis slot-names
```

## CSS splits
Cut at these line ranges. Do not change any rule.

**page.css:**
| Lines | New file |
|---|---|
| 1–60 | page/page-layout |
| 61–78 | code-viewer/code-view |
| 79–102 | page/api-table |
| 103–142 | page/docs-section |
| 143–199 | playground/playground |
| 200–218 | shell/ai-dialog |
| 219–253 | page/page-narrow |

**app.css:**
| Lines | New file |
|---|---|
| 11–74 | shell/tokens |
| 75–111 | shell/base |
| 112–124 | shell/header |
| 125–150 | search/search |
| 151–172 | shell/layout |
| 173–201 | tree/tree |
| 202–232 | shell/narrow |
| 233–245 | shell/toast |

Before you cut, check the line numbers again: the files may have changed since the audit.

The new `css/app.css` imports the files in the old cascade order, as below. Keep this order exactly.
```
page/page-layout, code-viewer/code-view, page/api-table, page/docs-section, playground/playground,
shell/ai-dialog, page/page-narrow, stage/stage, stage/mocks, stage/live, stage/layers,
stage/note-controls, present/present, examples/examples, shell/tokens, shell/base, shell/header,
search/search, shell/layout, tree/tree, shell/narrow, shell/toast
```

## Risks
- **Script load order.** The shell scripts share global names, so they must load in this order:
  - `preview-fonts.js` first;
  - the `data/*.js` files before `library-state.js`, `part-selectors.js` and `saved-offsets.js`;
  - `example-frames.js` reads `LIB` when it loads;
  - `text-input-mock.js` before `button-mock.js`;
  - `app.js` last.

  The move to ES modules removes this risk.
- **Hard-coded script list.** `compile-check/generate-snippets.cjs` has its own `SCRIPTS` list. Change it to match the new paths.
- **Paths in tools.** Update every path relative to `__dirname`, and every script string in `run-all.cjs`.
- **Paths in docs and tests.** Update the paths named in these docs and comments:
  - `docs/ANATOMY-TAGS.md`, `docs/PLAN.md`, `docs/REVIEW.md` and `preview/README.md`;
  - the usage comments in the test files.

## Status (2026-12-08): done

All moves, splits and renames above are applied. Then the shell became ES modules. Checker on the
source (`prototype/index.html prototype/css prototype/js prototype/tools preview/src preview/tools`):
before 3 FAIL, 26 WARN (plus the `build/` folders it did not see); after 0 FAIL, 0 WARN.

Changes to the plan, and why:
- **Dev client:** `tools/cli/dev/client/` moved to `prototype/js/dev-client/`. It is a module that
  imports shell modules with plain relative paths, like `js/stage/layout-edit/`. The dev server adds
  both as `<script type="module">` after `js/main.js`; the build bundles only `js/main.js`.
- **`library-steps.cjs`** moved to `tools/cli/` (dev and build both use it).
- **Library maps:** `LIBRARY_EXAMPLES` and `LIBRARY_PATTERNS` moved into `js/core/library-state.js`,
  next to `BY_ID`, so no module reads the library data at load time except that one.
- **Side effects:** each global listener is in a `start*` function; `js/main.js` calls them in the
  old script order.
- **Duplicate name:** `mockHtml` was declared in `stage/stage.js` and `examples/example-code.js`. As
  classic scripts the second one replaced the first, so the stage mock fallback printed an example
  mock row. Now `stageMockHtml` and `mockRequestHtml`; the fallback shows the component mock again.
- **Check hook:** the live checks read shell state through `window.neoDocsDev` (dev only).
- **Output:** `tools/compile-check/out*`, `tools/live-checks/out` and `prototype/shots` are in
  `.cache/`. `prototype/data/` and `prototype/preview/` stay where the shell loads them (a plain static
  server on `prototype/` still works) but are git-ignored output.
- **Deterministic build:** `generatedAt` is no longer in `library.json`.
- **Static build check:** a small Node static server replaces `python3 -m http.server`.
