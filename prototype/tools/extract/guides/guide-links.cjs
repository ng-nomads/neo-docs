/**
 * Relative links and images in a guide. The site is one page with hash routes, so a relative URL of
 * the repo does not work there:
 * - a link to another guide becomes `#/guides/<slug>` (with `?at=<heading id>` for an anchor);
 * - a link to a component file (or its folder, or a doc next to it) becomes the component page;
 *   a link with no folder that resolves (`a/b/x.component.ts` written from another root) matches
 *   by the end of the path, when exactly one component file ends that way;
 * - an in-page anchor `#x` becomes `#/guides/<this slug>?at=<id>`;
 * - an image is copied into the data folder with a content hash (guide-images.cjs);
 * - any other relative link is not a link on the site: the text stays, the problem is reported.
 * Absolute URLs (http, https, mailto) stay as they are.
 */
const path = require('path');

const isAbsoluteUrl = (href) => /^[a-z][a-z\d+.-]*:/i.test(href) || href.startsWith('//');

/** "a/b c/x.md#Part" -> { target: "a/b c/x.md", anchor: "part" }; the target is decoded. */
function splitHref(href) {
  const [target, anchor = ''] = href.split('#');
  let decoded = target;
  try { decoded = decodeURIComponent(target); } catch { /* keep the raw text */ }
  return { target: decoded.split('?')[0], anchor };
}

/** The heading id that the renderer makes for an anchor written for GitHub. */
const anchorId = (anchor, idPrefix) => `${idPrefix}${anchor.toLowerCase().replace(/[^\w]+/g, '-').replace(/^-|-$/g, '')}`;

/** The route of a guide, with the heading to open at. */
const guideRoute = (slug, anchor, idPrefix) => `#/guides/${slug}${anchor ? `?at=${anchorId(anchor, idPrefix)}` : ''}`;

/**
 * The component id of a file, by its full path or by the end of its path.
 * @param {string} file relative to the library root
 * @param {Map<string, string>} entryByFile component files and folders (relative) -> entry id
 */
function entryOfFile(file, entryByFile) {
  if (entryByFile.has(file)) return entryByFile.get(file);
  const folder = path.posix.dirname(file);
  if (file.endsWith('.md') && entryByFile.has(folder)) return entryByFile.get(folder);
  if (file.split('/').length < 3) return null;
  const matches = [...entryByFile.keys()].filter((known) => known.endsWith(`/${file}`));
  return matches.length === 1 ? entryByFile.get(matches[0]) : null;
}

/**
 * The link and image rewriters for one guide.
 * @param options { file, slug, idPrefix, slugByFile: Map, entryByFile: Map, copyImage(file) -> url | null, problems: string[] }
 * @returns {{ resolveLink(href): string | null, resolveImage(src): string | null }}
 */
function createGuideLinks(options) {
  const { file, slug, idPrefix, slugByFile, entryByFile, copyImage, problems } = options;
  const folder = path.posix.dirname(file);
  const resolvePath = (target) => path.posix.normalize(path.posix.join(folder === '.' ? '' : folder, target)).replace(/\/$/, '');
  const report = (kind, href) => problems.push(`guides: ${file}: the ${kind} "${href}" is not a guide, a component or a file in the library`);
  return {
    resolveLink(href) {
      if (!href || isAbsoluteUrl(href)) return href;
      if (href.startsWith('#')) return guideRoute(slug, href.slice(1), idPrefix);
      const { target, anchor } = splitHref(href);
      const resolved = resolvePath(target);
      if (slugByFile.has(resolved)) return guideRoute(slugByFile.get(resolved), anchor, idPrefix);
      const entryId = entryOfFile(resolved, entryByFile) || entryOfFile(target.replace(/^(\.\.?\/)+/, ''), entryByFile);
      if (entryId) return `#/${entryId}/overview`;
      report('link', href);
      return null;
    },
    resolveImage(src) {
      if (!src || isAbsoluteUrl(src)) return src;
      const url = copyImage(resolvePath(splitHref(src).target));
      if (!url) report('image', src);
      return url;
    },
  };
}

/**
 * Component files and folders -> entry id, relative to the library root.
 * @param entries library entries (`id`, `path` relative to sourceDir)
 */
function entryFileMap(entries, { libraryRoot, sourceDir }) {
  const map = new Map();
  entries.forEach((entry) => {
    const file = path.relative(libraryRoot, path.join(sourceDir, entry.path)).split(path.sep).join('/');
    map.set(file, entry.id);
    if (!map.has(path.posix.dirname(file))) map.set(path.posix.dirname(file), entry.id);
  });
  return map;
}

module.exports = { createGuideLinks, entryFileMap, anchorId };
