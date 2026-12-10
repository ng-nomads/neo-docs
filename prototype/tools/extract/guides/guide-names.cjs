/**
 * Names and order of the guides, from the file path and the first heading:
 * - title: the first H1, else the file name in words. CONTRIBUTING and CHANGELOG get a fixed title;
 *   a README with no H1 is "Introduction" at the root, else the name of its folder.
 * - group: the folders of the path in words ("docs/ADR/ACME Auto Complete Multiple" -> Docs, ADR,
 *   ACME Auto Complete Multiple). Files at the library root are in the group "Overview".
 * - slug: the path in lower case with "-" ("docs/migrations/input-link-migration").
 * - summary: the first sentence of the first paragraph, at most 160 characters.
 * - order: the config `order` (files or folders) first, then README, then A to Z.
 */
const ROOT_GROUP = 'Overview';
const FIXED_TITLES = { 'contributing.md': 'Contributing', 'changelog.md': 'Changelog', 'license.md': 'License' };
const SUMMARY_LENGTH = 160;

/** A file name without the `{config}/` prefix of a guide next to the config file. */
const withoutRoot = (file) => file.replace(/^\{config\}\//, '');

/**
 * "input-link_migration" -> "Input link migration". A name with spaces ("Focus-Only Styling") and a
 * name in capitals with no separator ("ADR") stay as they are. A short name ("faq") is an acronym: "FAQ".
 */
function words(name) {
  if (/\s/.test(name.trim())) return name.trim();
  if (/^[a-z]{2,3}$/.test(name)) return name.toUpperCase();
  const spaced = name.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  const isShout = spaced === spaced.toUpperCase() && /[A-Z]{4,}/.test(spaced) && spaced.includes(' ');
  const text = isShout ? spaced.toLowerCase() : spaced;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * @param {string} file relative path, "/" between folders
 * @param {{ depth: number, text: string }[]} headings the table of contents of the file
 */
function guideTitle(fileName, headings) {
  const file = withoutRoot(fileName);
  const name = file.split('/').pop();
  const fixed = file.includes('/') ? null : FIXED_TITLES[name.toLowerCase()];
  if (fixed) return fixed;
  const first = headings.find((heading) => heading.depth === 1);
  if (first && first.text.trim()) return first.text.trim();
  if (/^readme\.md$/i.test(name)) return file.includes('/') ? words(file.split('/').slice(-2)[0]) : 'Introduction';
  return words(name.replace(/\.md$/i, ''));
}

/** The group path of a guide: its folders in words, or ["Overview"] at the root. */
function guideGroup(file) {
  const folders = withoutRoot(file).split('/').slice(0, -1);
  return folders.length ? folders.map(words) : [ROOT_GROUP];
}

/** A URL-safe id from the path. Two paths with the same slug get "-2", "-3". */
function slugOf(file, usedSlugs) {
  const base = withoutRoot(file).replace(/\.md$/i, '').toLowerCase().replace(/[^a-z0-9/]+/g, '-').replace(/-*\/-*/g, '/').replace(/^-+|-+$/g, '') || 'guide';
  let slug = base;
  for (let count = 2; usedSlugs.has(slug); count += 1) slug = `${base}-${count}`;
  usedSlugs.add(slug);
  return slug;
}

/** Plain text of the first paragraph of the HTML, cut at the first sentence end. */
function summaryOf(html) {
  const paragraph = (html.match(/<p>([\s\S]*?)<\/p>/) || [])[1] || '';
  const text = paragraph.replace(/<[^>]+>/g, '').replace(/&[a-z#0-9]+;/gi, (entity) => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" })[entity] || ' ')
    .replace(/\s+/g, ' ').trim();
  const sentence = (text.match(/^.*?[.!?](?=\s|$)/) || [text])[0];
  return sentence.length > SUMMARY_LENGTH ? `${sentence.slice(0, SUMMARY_LENGTH - 1).replace(/\s+\S*$/, '')}…` : sentence;
}

/** The place of a file in the config order: the first entry that is the file or one of its folders. */
function rankOf(file, order) {
  const index = order.findIndex((entry) => file === entry || file.startsWith(`${entry}/`));
  return index < 0 ? order.length : index;
}

const isReadme = (guide) => /^readme\.md$/i.test(guide.file.split('/').pop());

/**
 * Sorts the guides: by group (own guides of a folder before its sub-folders), then in the group.
 * A group comes as early as its first guide in the config order; at the same rank the root group
 * comes first, then groups A to Z.
 * @param guides [{ file, title, group }]
 * @param {string[]} order
 */
function sortGuides(guides, order) {
  const groupRank = new Map();
  guides.forEach((guide) => guide.group.forEach((_, depth) => {
    const key = guide.group.slice(0, depth + 1).join('/');
    groupRank.set(key, Math.min(groupRank.has(key) ? groupRank.get(key) : Infinity, rankOf(guide.file, order)));
  }));
  const compareGroups = (first, second) => {
    for (let depth = 0; depth < Math.max(first.length, second.length); depth += 1) {
      if (first[depth] === second[depth]) continue;
      if (first[depth] === undefined) return -1;
      if (second[depth] === undefined) return 1;
      const firstKey = first.slice(0, depth + 1).join('/');
      const secondKey = second.slice(0, depth + 1).join('/');
      const byRank = groupRank.get(firstKey) - groupRank.get(secondKey);
      if (byRank) return byRank;
      if (depth === 0 && (first[0] === ROOT_GROUP) !== (second[0] === ROOT_GROUP)) return first[0] === ROOT_GROUP ? -1 : 1;
      return first[depth].localeCompare(second[depth]);
    }
    return 0;
  };
  return [...guides].sort((first, second) => compareGroups(first.group, second.group)
    || rankOf(first.file, order) - rankOf(second.file, order)
    || Number(isReadme(second)) - Number(isReadme(first))
    || first.title.localeCompare(second.title));
}

module.exports = { guideTitle, guideGroup, slugOf, summaryOf, sortGuides, words, ROOT_GROUP };
