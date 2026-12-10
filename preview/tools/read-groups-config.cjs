/**
 * Reads the optional `groups` block of the config: how the navigation tree is grouped.
 *
 *   "groups": { "tag": "docsGroup", "fromStories": true, "order": ["Atoms", "Molecules", "Organisms"] }
 *
 * - tag: the JSDoc tag on the class that gives the group path, for example `@docsGroup Organisms/Analytics`.
 * - fromStories: use the title of the Storybook story (minus its last segment) when there is no tag.
 * - order: the top-level groups that come first, in this order. The other groups follow, A to Z.
 * - folders: { "<folder under library.sourceDir>": "<Group/Sub group>" } for entries with no tag and
 *   no story (extract/groups/map-folders.cjs). The longest matching folder wins.
 * All keys are optional. A wrong value stops with one clear line that names the option.
 */
const KNOWN = ['tag', 'fromStories', 'order', 'folders'];

function fail(message) {
  throw new Error(`Config error: ${message}`);
}

function readTag(value) {
  if (value === undefined) return 'docsGroup';
  if (typeof value !== 'string' || !/^[A-Za-z][\w-]*$/.test(value)) fail('groups.tag must be a tag name without "@", for example "docsGroup".');
  return value;
}

function readOrder(value) {
  if (value === undefined) return [];
  const isTextList = Array.isArray(value) && value.every((item) => typeof item === 'string' && item.trim());
  if (!isTextList) fail('groups.order must be a list of group names, for example ["Atoms", "Molecules"].');
  if (new Set(value).size !== value.length) fail('groups.order names the same group twice.');
  return value.map((item) => item.trim());
}

function readFolders(value) {
  if (value === undefined) return {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('groups.folders must be an object, for example { "molecules": "General" }.');
  Object.entries(value).forEach(([folder, group]) => {
    if (!folder || folder.startsWith('/') || folder.endsWith('/') || folder.split('/').includes('..')) fail(`groups.folders: "${folder}" must be a folder under library.sourceDir, for example "molecules/inputs".`);
    if (typeof group !== 'string' || !group.split('/').every((part) => part.trim())) fail(`groups.folders.${folder} must be a group path, for example "Input" or "Input/Pickers".`);
  });
  return { ...value };
}

/** @returns {{ tag: string, fromStories: boolean, order: string[], folders: Record<string, string> }} */
function readGroupsConfig(raw) {
  if (raw === undefined) return { tag: 'docsGroup', fromStories: true, order: [], folders: {} };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail('groups must be an object.');
  Object.keys(raw).filter((key) => !key.startsWith('$')).forEach((key) => {
    if (!KNOWN.includes(key)) fail(`groups.${key} is not a known option. Known options: ${KNOWN.join(', ')}.`);
  });
  if (raw.fromStories !== undefined && typeof raw.fromStories !== 'boolean') fail('groups.fromStories must be true or false.');
  return { tag: readTag(raw.tag), fromStories: raw.fromStories !== false, order: readOrder(raw.order), folders: readFolders(raw.folders) };
}

module.exports = { readGroupsConfig };
