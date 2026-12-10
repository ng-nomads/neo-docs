/**
 * The guides step of the extract: finds the guide files (select-guides.cjs), renders each with the
 * markdown renderer of the component docs (same sanitizing, code highlighting and mermaid blocks),
 * rewrites relative links and images (guide-links.cjs, guide-images.cjs), and names and sorts them
 * (guide-names.cjs). It writes nothing itself: write-guides.cjs writes the data files.
 */
const fs = require('fs');
const { hasMermaidBlock } = require('../markdown/render-markdown.cjs');
const { selectGuides, componentDocFiles, fileOnDisk } = require('./select-guides.cjs');
const { guideTitle, guideGroup, slugOf, summaryOf, sortGuides } = require('./guide-names.cjs');
const { createGuideLinks, entryFileMap } = require('./guide-links.cjs');
const { createImageCopier, clearImages } = require('./guide-images.cjs');

/** Before every heading id of a guide, so an id never equals an id of the shell page. */
const ID_PREFIX = 'g-';
const FRONT_MATTER = /^---\r?\n[\s\S]*?\r?\n---\r?\n/;
/** The first H1 of the page: the page head shows it as the title, so the article does not repeat it. */
const FIRST_H1 = /^\s*<h1 [^>]*>[\s\S]*?<\/h1>\n?/;

/**
 * One guide: its HTML and the fields of the guide index.
 * @param {string} file relative to the library root
 * @param context { roots, renderMarkdown, slugByFile, entryByFile, copyImage, problems }
 */
function renderGuide(file, context) {
  const source = fs.readFileSync(fileOnDisk(file, context.roots), 'utf8').replace(FRONT_MATTER, '');
  const slug = context.slugByFile.get(file);
  const links = createGuideLinks({ ...context, file, slug, idPrefix: ID_PREFIX });
  const { html, toc } = context.renderMarkdown(source, { ...links, idPrefix: ID_PREFIX });
  const title = guideTitle(file, toc);
  const firstHeading = toc.find((heading) => heading.depth === 1);
  const body = firstHeading && firstHeading.text.trim() === title ? html.replace(FIRST_H1, '') : html;
  return {
    slug,
    file,
    title,
    group: guideGroup(file),
    summary: summaryOf(body),
    words: source.split(/\s+/).filter(Boolean).length,
    headings: toc.filter((heading) => heading.depth > 1),
    hasMermaid: hasMermaidBlock(body),
    html: body,
  };
}

/** Config `order` entries that name no guide file or folder. */
function orderProblems(order, files) {
  return order.filter((entry) => !files.some((file) => file === entry || file.startsWith(`${entry}/`)))
    .map((entry) => `guides: the order entry "${entry}" names no guide file or folder`);
}

/**
 * @param options { libraryRoot, configDir, sourceDir, entries, rules, renderMarkdown, dataDir, keepImages }
 *   rules: the `guides` config (guides-config.cjs); dataDir: where images go (null: check only);
 *   keepImages: do not remove the images of the last run (a site with many libraries shares the folder)
 * @returns {{ guides: object[], problems: string[] }} the guides in menu order and the warnings
 */
function buildGuides(options) {
  const { libraryRoot, configDir, sourceDir, entries, rules, renderMarkdown, dataDir, keepImages = false } = options;
  if (!rules.enabled) return { guides: [], problems: [] };
  const roots = { libraryRoot, configDir };
  const componentDocs = componentDocFiles(entries, { libraryRoot, sourceDir });
  const { files, problems } = selectGuides({ roots, rules, componentDocs });
  const usedSlugs = new Set();
  const slugByFile = new Map(files.map((file) => [file, slugOf(file, usedSlugs)]));
  if (dataDir && !keepImages) clearImages(dataDir);
  const context = {
    roots,
    renderMarkdown,
    slugByFile,
    entryByFile: entryFileMap(entries, { libraryRoot, sourceDir }),
    copyImage: createImageCopier({ roots, dataDir }),
    problems,
  };
  const guides = files.map((file) => renderGuide(file, context));
  return { guides: sortGuides(guides, rules.order), problems: [...problems, ...orderProblems(rules.order, files)] };
}

/**
 * The groups of the sorted guides, in menu order: [{ path: ['Docs', 'ADR'], slugs: [...] }].
 * @param guides sorted guides
 */
function groupsOf(guides) {
  const groups = [];
  guides.forEach((guide) => {
    const key = guide.group.join('/');
    let group = groups.find((candidate) => candidate.path.join('/') === key);
    if (!group) groups.push(group = { path: guide.group, slugs: [] });
    group.slugs.push(guide.slug);
  });
  return groups;
}

module.exports = { buildGuides, groupsOf, ID_PREFIX };
