# compile-check

Compiles every code-viewer snippet (169 entries, two states) with `ngc` and `strictTemplates`
against the library source. Run from the neo-docs folder:

    node prototype/tools/checks/compile-check/run-compile-check.cjs            # strict off, as in the review
    node prototype/tools/checks/compile-check/run-compile-check.cjs --strict   # strict on, like most apps

The library comes from the neo-docs config (`--config <file>`, `NEO_DOCS_CONFIG`, else
`trial/neo-docs.config.json`); it needs its `node_modules`. It only reads the library.
The snippets come from the shell modules in `prototype/js/code-generator/`: esbuild bundles them
for Node (`generate-snippets.cjs`). Output goes to `.cache/compile-snippets/` (`errors.json` has
every error); the example compile writes to `.cache/compile-examples/`.
Exit code 1 means at least one snippet does not compile.
