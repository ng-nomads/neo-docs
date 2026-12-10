/*
 * `--library <slug or package>` (repeatable) on `neo-docs build`, `dev` and `check` (docs/MULTI-LIBRARY.md
 * 8.1): keep only the libraries that the values name. A value is a library slug (`ui-core`) or a package
 * name (`@ng-nomads/ui-core`). A value that names no library stops the run with one sentence.
 * The plan keeps the full list in `allLibraries`, so a split site can link to the libraries that this
 * run does not build. `dependsOn` keeps only kept slugs: a library that is not built is a package
 * outside the site for this run.
 */

/** The `--library` values of an argument list, in order, with no repeats. */
function libraryArguments(argv) {
  const values = [];
  argv.forEach((value, index) => {
    if (value === '--library' && argv[index + 1] && !argv[index + 1].startsWith('--')) values.push(argv[index + 1]);
    else if (value.startsWith('--library=')) values.push(value.slice('--library='.length));
  });
  return [...new Set(values.flatMap((value) => value.split(',')).map((value) => value.trim()).filter(Boolean))];
}

/**
 * @param plan the library plan (library-plan.cjs)
 * @param only the wanted slugs or package names; empty or none: every library
 * @returns the plan with only the wanted libraries, in plan order
 */
function keepWantedLibraries(plan, only) {
  const allLibraries = plan.libraries;
  if (!only || !only.length) return { ...plan, allLibraries };
  const unknown = only.filter((value) => !allLibraries.some((library) => library.slug === value || library.name === value));
  if (unknown.length) {
    const known = allLibraries.map((library) => `${library.slug} (${library.name})`).join(', ');
    throw new Error(`Config error: --library ${unknown.join(', ')} names no library of this config. Known libraries: ${known}.`);
  }
  const kept = allLibraries.filter((library) => only.includes(library.slug) || only.includes(library.name));
  const keptSlugs = new Set(kept.map((library) => library.slug));
  const libraries = kept.map((library) => ({ ...library, dependsOn: library.dependsOn.filter((slug) => keptSlugs.has(slug)) }));
  return { ...plan, libraries, allLibraries };
}

module.exports = { keepWantedLibraries, libraryArguments };
