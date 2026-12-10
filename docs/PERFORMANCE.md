# Performance

This page gives the time and memory of neo-docs on the trial library. It tells you how to measure
them again and which budgets apply. Measured on 2026-12-10.

## Test set-up

- Machine: Apple M2 Max (12 cores, 32 GB), macOS, Node 24.20.0, TypeScript 5.9.3 (from the library).
- Trial library: 411 source files in `library.sourceDir`, 169 components and directives,
  542 declarations, 2 122 relations, 44 guides. The TypeScript program has 877 files (7.2 MB):
  2.4 MB TypeScript lib files, 1.5 MB library, 3.3 MB Angular, rxjs and other packages.
- Other programs used the machine at the same time (load average 7 to 8). So we ran the old and
  the new code one after the other, and we give the median.
- "Before" is the code of 2026-12-09 with the phase timer added. "After" is the code of this change.

## Results

| What | Before | After |
| --- | --- | --- |
| Cold extract, new process (median of 9) | 1.95 s | 1.57 s |
| Cold extract, peak memory | 616 MB | 568 MB |
| `neo-docs dev`, edit of a guide or a docs file next to the config | 2.6 s (2.8-3.1 s in the main dev log) | 0.45 s |
| `neo-docs dev`, edit of an examples `.md` (`*.examples.md`) | 2.7 s | 0.47 s |
| `neo-docs dev`, edit of an `.md` in the library | 2.6 s | 0.65 s |
| `neo-docs dev`, edit of a `.html` template: data / page ready | 2.6 s / 2.8 s | 0.69 s / 1.36 s |
| `neo-docs dev`, edit of a `.ts` file: data / page ready | 3.1 s / 3.4 s | 0.81 s / 2.65 s |
| `neo-docs dev`, config edit: data / page ready (full restart) | 2.8 s / 9.2 s | 2.3 s / 8.7 s |
| `neo-docs dev`, first start: data / page ready | 5.1 s / 12.6 s | 4.7 s / 12.1 s |
| `neo-docs build` (median of 3) | 7.9 s | 7.5 s |
| `neo-docs build`, peak memory (the Angular build) | 2.1 GB | 2.1 GB |
| `neo-docs check` | 6.3 s | 5.9 s |
| Static site output (373 files) | | the same bytes (SHA-256 of every file) |

"Data" is the library job of the dev server (the line `library: extracted in N ms`). "Page ready"
is the time until the data and the preview are both new. The dev numbers come from a dev server on
a copy of the library (the library repo is read-only), with quality off.

### Multi-library support (2026-12-10)

The trial now reads its second entry point (`/icons`: 99 more public declarations, one more guide).
Same machine, median of 5 (`npm run bench -- --runs 5 --budget` passes):

| What | Before | After |
| --- | --- | --- |
| Cold extract, new process | 1532 ms | 1608 ms |
| Cold extract, peak memory | 570 MB | 569 MB |
| Program load | 688 ms | 710 ms |
| Dev worker, save with no change (warm program) | 255-264 ms | 268-270 ms |
| Dev worker, `.md` save in the library | 242-250 ms | 250 ms |
| Dev worker, `.ts` save in the library | 328-337 ms | 333-334 ms |
| 3-library fixture (`angular-cli`, 8 components), cold extract / new process | | 600 ms / 0.68 s |

Phases 6 and 7 (preview profiles, `--split`, `--cache`), same machine, but with a second agent
building at the same time (load average 7 to 11), so the trial build is slower by noise:

| What | Before | After |
| --- | --- | --- |
| Trial `neo-docs build` | 7.5 s (table above) | 7.8-8.7 s (3 runs, loaded machine) |
| Trial static output (374 files) | | the same bytes for every file of the preview and the data; the shell changed in the same hour (other agent: the library switcher), see below |
| Fixture, `neo-docs build` (one site, 3 libraries, one preview) | not possible (no multi-library preview) | 2.3-2.5 s |
| Fixture, `neo-docs build --split` (3 sites, 3 preview builds) | | 5.2-6.5 s |
| Fixture, `--split --cache`, every site a hit | | 0.2 s |
| Fixture preview build (`ng build`, 3 libraries) | | 1.4 s |
| Cold extract, `npm run bench -- --runs 5 --budget` | 1608 ms | 1609 ms (passes) |

The trial byte check: the 374 files of a build made before the phase 6 and 7 code and of one made
after it differ only in `index.html`, `assets/app.*.css` and `assets/main.*.js`. Those come from
`prototype/js` and `prototype/css` (the shell switcher of the other agent), not from this code.
`preview/` and `data/` are the same bytes.
The mermaid chunk names (`assets/mermaid/part.<hash>.js`) depended on the folder that the build
ran from (esbuild hashes the paths relative to the working folder): `npm run build` and the static
build check gave other names for the same content. The bundle now runs in the mermaid package
folder, so the names are the same from any folder (they changed once).

The dev worker numbers are worker-level (`extractToFolder` with a kept program loader and the saved
file, on a copy of the trial), run before and after back to back. The dev worker keeps the library
plan between saves; without that, each save walked the library folders again (+5 ms).

### Cold extract by phase (ms, median)

| Phase | Before | After | Change |
| --- | ---: | ---: | --- |
| program load (parse the 877 files) | 712 | 709 | none: this is the floor |
| entries > members (type checker) | 165 | 164 | |
| entries > stories | 168 | 85 | each stories file is parsed once, not twice |
| entries > markdown docs | 98 | 87 | a file shared by two components is rendered once |
| finish entries (parents) | 116 | 23 | regular expressions made once per entry |
| examples > example program | 200 | 25 | it uses the parsed `.d.ts` files of the library program |
| guides | 86 | 80 | |
| inventory > relations | 134 | 138 | |
| write library, inventory, guides | 43 | 38 | guide files are written only when they change |

### Build by step (ms, after)

| Step | Time |
| --- | ---: |
| extraction (new process) | 1 540 |
| quality data | 67 |
| preview: prepare (generate steps, fonts) | 195 |
| preview: `ng build` (the library's Angular) | 4 900 |
| preview: inline scripts (minify 8.6 MB) | 360 |
| shell bundle (esbuild, fonts, hashes) | 210 |
| output check | 60 |

The Angular build is two thirds of the build time. neo-docs does not control it.

## What we changed

1. **The dev server keeps the extract process.** Before, each save started a new Node process that
   loaded the TypeScript program again (about 0.9 s) and the modules (about 0.2 s). Now a worker
   process (`extract/session/extract-worker.cjs`) stays alive. When no program file changed (an
   `.md`, `.html`, guide or docs file edit), it uses the same program and type checker again. After
   a `.ts` edit it makes a new program with `oldProgram`. Only the changed file is parsed and bound
   again (`source-cache.cjs`). After each run it collects garbage, so its memory stays at about
   640 MB.
2. **Parsed text is kept by file and text.** Stories files, component docs and templates are parsed
   once per text. The examples program uses the parsed package `.d.ts` files of the library program.
3. **Parent links use a word index.** `finish entries` tested each entry against each component
   with new regular expressions: 13 s on a library 10 times the trial. The index
   (`render-needs/use-index.cjs`) tests only the components that contain the needed words.
4. **Less work outside the extract.** The Tailwind step runs only for a change inside the library
   (not for docs next to the config). The preview minify is skipped when the built script is the
   same. Each folder is read once per extract run (`withSharedWalk`). Guide files are written only
   when they change.
5. **Measure in place.** The phase timer (`profile/phase-timer.cjs`) and the bench
   (`profile/bench-extract.cjs`) make these numbers again.

Every change keeps the data the same. We compared the worker output with a cold extract after each
kind of edit (`.md`, `.html`, `.ts`, new file, removed file, docs file). We compared the trial data
and the 10x data with the old code. We compared every file of the static site.

## Scale

We copied the trial source 3, 5 and 10 times into a scratch library (new selectors and class names
per copy) and ran the cold extract.

| Copies | Source files | Entries | Before | After | Peak memory (after) |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 514 | 170 | 2.2 s | 2.0 s | 0.72 GB |
| 3 | 1 542 | 510 | 4.3 s | 3.3 s | 1.00 GB |
| 5 | 2 570 | 850 | 7.0 s | 4.3 s | 1.21 GB |
| 10 | 5 140 | 1 700 | 17.2 s | 7.0 s | 1.77 GB |

- The time is now linear: about 1.4 s, plus 0.55 s for each 500 source files. Before, the parent
  links grew with the square of the entries.
- The memory is about 0.6 GB, plus 0.12 GB for each 500 source files. Memory is the first limit.
  At about 15 000 source files the extract needs about 4 GB. That is near the default heap limit of
  Node on a 64-bit machine. For a library of that size, set `NODE_OPTIONS=--max-old-space-size=8192`.
- In `neo-docs dev` on the 10x library, a save gives new data in 1.7 s (`.md`, `.html`) or 2.4 s
  (`.ts`). The worker makes all data again on each save. The next step is to keep the entries of
  files that did not change.

## How to measure

```sh
NEO_DOCS_PROFILE=1 node prototype/tools/extract/main.cjs        # one cold extract, phase table on stderr
npm run bench                                                    # median of 5 cold extracts
npm run bench -- --runs 3 --budget                               # exit code 1 when over budget (for CI)
NEO_DOCS_PROFILE=1 npm run dev                                   # a table for each library job and extract run
NEO_DOCS_PROFILE=1 npm run build                                 # a table for each build step
NEO_DOCS_PROFILE_FILE=profile.jsonl npm run build                # one JSON line for each table
```

A phase name with ` > ` is part of the phase before the `>`. A phase that runs for each entry shows
the sum and the count. To add a phase, wrap the call in `extractTimer.measure('name', () => ...)`.

## Budgets

| Budget | Value | Where it is checked |
| --- | --- | --- |
| Cold extract of the inventory fixture library | < 6 s | `npm test` (`profile/extract-budget.test.cjs`) |
| Extract with the kept program, fixture library | < 1.5 s | `npm test` |
| Cold extract of the trial library, wall time | < 6 s | `npm run bench -- --budget` |
| Cold extract of the trial library, peak memory | < 1 200 MB | `npm run bench -- --budget` |
| Dev save of an `.md` or guide file (trial) | < 1 s | target; today 0.45-0.65 s |
| Dev save of a `.ts` file, data (trial) | < 1.5 s | target (PLAN.md 2.7); today 0.8 s |
| Cold extract per 500 source files | < 1 s | target; today 0.55 s |

The budgets are about 3 times the values of today, so a slow CI machine passes. A step that becomes
10 times slower fails.

## Known costs that stay

- The worker keeps about 640 MB in memory while `neo-docs dev` runs. Before, the extract process
  stopped after each save.
- The quality step reads `library.json` again and writes it again (about 60 ms).
- The program load (0.7 s) is the floor of a cold extract. Most of it is the TypeScript lib files.
