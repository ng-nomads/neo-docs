/*
 * The URL name of each library (docs/MULTI-LIBRARY.md 4.1). Default: the last part of the package
 * name (`@ng-nomads/ui-core` -> `ui-core`). When two libraries get the same default, both use the full
 * name in kebab case (`@ng-nomads/core` -> `ng-nomads-core`). The config can set `slug` per library; the
 * config checks (config/validate-libraries.cjs) stop a reserved, a wrong or a duplicate slug.
 */

/** Route names of the site: a library slug cannot be one of them. */
const RESERVED_SLUGS = Object.freeze(['guides', 'dashboard', 'examples', 'search', 'all', 'api', 'components', 'libraries', 'preview', 'assets', 'data']);
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

/** `@Nn/UI_Core` -> `nn-ui-core`. */
const kebabName = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** The default slug: the last part of the package name. */
const defaultSlug = (name) => kebabName(name.split('/').pop()) || kebabName(name) || 'library';

/** Sets `slug` on each library: the config slug when given, else the default (full name on a collision). */
function assignSlugs(libraries, slugOverrides = new Map()) {
  const counts = new Map();
  libraries.forEach((library) => counts.set(defaultSlug(library.name), (counts.get(defaultSlug(library.name)) || 0) + 1));
  libraries.forEach((library) => {
    const fallback = counts.get(defaultSlug(library.name)) > 1 ? kebabName(library.name) : defaultSlug(library.name);
    library.slug = slugOverrides.get(library.name) || fallback;
  });
  return libraries;
}

/** The problem with a slug in one sentence, or null when it is good. */
function slugProblem(slug) {
  if (!SLUG_PATTERN.test(slug)) return `the library slug "${slug}" must use only a-z, 0-9 and "-", and start with a letter or a digit.`;
  if (RESERVED_SLUGS.includes(slug)) return `the library slug "${slug}" is a route name of the site; reserved names: ${RESERVED_SLUGS.join(', ')}.`;
  return null;
}

module.exports = { assignSlugs, defaultSlug, slugProblem, RESERVED_SLUGS };
