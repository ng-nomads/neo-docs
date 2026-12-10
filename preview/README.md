# neo-docs preview (spike of PLAN.md M3)

A small Angular app that renders ONE real library component (`?entry=<className>`), ONE example
(`?example=<id>`, the generated component in `generated/examples/`), or the variant grid of a
component (`?variants=<entry id>`, every cell a real render in this one iframe). HTTP requests are
answered by the mock backend from the example's mocks; there are no real network calls unless the
config sets `preview.network: true`.
The prototype shell loads it in `<iframe sandbox="allow-scripts">` and drives it by `postMessage`.

Nothing in `src/` or `tools/` names a library. All library values come from one config file.

## Commands

Run them from the neo-docs folder. The config is `--config <file>`, else `NEO_DOCS_CONFIG`, else
`trial/neo-docs.config.json`.

```sh
npm run dev                                                # same as the next line
node prototype/tools/cli/neo-docs.cjs dev                  # http://localhost:8888/, watch mode
node prototype/tools/cli/neo-docs.cjs dev --port 8890      # another port
node prototype/tools/cli/neo-docs.cjs build                # static site in ./site
node prototype/tools/cli/neo-docs.cjs build --out <folder>
node prototype/tools/cli/neo-docs.cjs check                # the docs check
```

`dev` serves `prototype/` on 127.0.0.1, watches the library sources and the config folder, and
rebuilds only what a change needs:

| Change | What runs | Then the open page |
| --- | --- | --- |
| library `.ts`, `.html` | extraction, generate steps, Angular watch rebuild | new data and new preview frames |
| library `.scss`, `.css` | generate steps (Tailwind), Angular watch rebuild | new preview frames |
| `*.examples.md`, other `.md`, sidecar `.json` | extraction, example components (Angular rebuilds when they change) | new data (and frames) |
| config, providers, stubs, library assets | everything again | new data, frames and fonts |

The page updates in place: no page reload; the route, scroll, note values, content and Box model
switch stay. A small status says "Rebuilding…", "Updated", or lists the build errors as `file:line`
(an error in an example component points at its md line); the last good preview stays.
Measured on the trial library: a template change is in the page about 3 s after the save, a
`.ts` change about 3 s, an examples md change about 4 s (extraction 1.5 s + Angular 0.3-2.5 s + inline 0.3 s).
The log is in the terminal (`NEO_DOCS_DEBUG=1` also prints the Angular output).

`build` writes a static folder: `index.html`, `assets/` (the shell modules bundled into one
minified file, CSS, data scripts, shell fonts, all with a content hash), `data/library.json`, `preview/` (one HTML file
with the scripts inline, hashed styles, self-hosted fonts) and `_headers`. It has no dev client and
no event stream, and it calls no other host. Any static server can serve it, for example
`npx serve site` or `python3 -m http.server 8080 --directory site`. The same input gives the
same bytes, so the hashes change only when the content does.

## Build the preview only

```sh
cd neo-docs/preview
node tools/build-preview.cjs                      # uses ../trial/neo-docs.config.json
node tools/build-preview.cjs --config <file>      # or NEO_DOCS_CONFIG=<file>
```

Steps: `prepare-build.cjs` (generated inputs in `generated/` by `tools/generate/`, self-hosted
fonts by `tools/fonts/`, sidecar data for the shell), `ng build` with the library's own Angular CLI
(`node_modules` is a link to the library's; `prepare-build.cjs` makes it), then `inline-scripts.cjs` (copies the build to
`preview.outputPath`, scripts inline in `index.html`). Generated files are written only when their
content changes, so the dev watcher does not rebuild for nothing.

## Fonts

`preview.fonts` in the config lists font stylesheets (a URL, or a local CSS file). The build
downloads each stylesheet and each font file once (cache: `preview/.cache/fonts/`), writes the font
files with a content hash into `preview/fonts/` with `fonts.json`, and puts the other rules of the
stylesheets (for example the `.material-symbols-outlined` class) into the preview head. Do not put
font `<link>` tags into `preview.head`.

At run time the shell fetches each font file once and posts the bytes to each preview frame
(`need-fonts` → `fonts`). The preview adds the faces (`src/boot/load-fonts.ts`) before the app
starts, and the shell shows a frame only after its preview reports `rendered`. So a component never
shows a fallback font or an icon ligature name. Opened by itself, the preview fetches the files.

Why inline scripts: a sandboxed iframe has an opaque origin. Module scripts load in CORS mode, and a
plain static server sends no `Access-Control-Allow-Origin` header. Inline scripts need no fetch.

## Messages

| Direction | Type | Payload |
| --- | --- | --- |
| shell → preview | `set-inputs` | `inputs`, optional `formValue` |
| shell → preview | `set-content` | `html` (nodes strategy: projectableNodes) |
| shell → preview | `measure` | `parts`: part name → CSS selector, `slots`, `backdrop`, `reserved` (from the sidecar) |
| shell → preview | `highlight` | `part` or `null` |
| shell → preview | `fonts` | `files`: file name → ArrayBuffer (answer to `need-fonts`) |
| preview → shell | `need-fonts` | none; sent before the app starts |
| preview → shell | `ready`, `rendered`, `output`, `parts` (part rects, slot rects, box model), `size`, `hover`, `inspect` | see `src/app/bridge/shell-bridge.ts` |

## Add a second library

1. Run the extractor on the library to get its `library.json` (`prototype/tools/extract`).
2. Copy `trial/neo-docs.config.json` to a new folder and set: `library.root`, `entry`, `sourceDir`,
   `importName`, `tsconfigPaths`, `data`, `preview.styles`, `preview.generate` (the library's own
   code-generation steps, if any), `preview.assets`, `preview.head` (other head tags),
   `preview.fonts` (font stylesheets), `preview.zone`, `preview.outputPath`, `site.sidecarData`.
3. Optional: `preview.providers` (a `.ts` file that exports `previewProviders`, like the library's
   Storybook providers) and `preview.stubs` (exports `needsDocsStubs` and `docsStubProviders`).
4. Optional: sidecars `<name>.docs.json` in the `sidecars` folder: `component`, `args`, `content`,
   `formValue`, `content` and `anatomy.backdrop` (the element of the box-model backdrop). Parts and slots go in the front-matter of the component's `*.examples.md` (PLAN.md "Examples and variants"); the shell reads them from `library.json` `anatomy.parts` / `anatomy.slots`. Notes come from `anatomy.sections` in library.json. Without a sidecar, notes are picked from the inputs, slots are found from the DOM, and
   arrows aim at generic parts (label, input, icon, hint, error, button, choice, list) or the component box.
5. Point `preview/node_modules` at the library's `node_modules`, then run
   `node tools/build-preview.cjs --config <new config>`.
