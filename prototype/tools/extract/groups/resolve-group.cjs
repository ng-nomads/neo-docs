/*
 * Where the group path of an entry comes from. First match wins:
 *   1. the JSDoc tag on the class (`@docsGroup Organisms/Analytics`),
 *   2. the title of the Storybook story, when `groups.fromStories` is not false,
 *   3. the folder (the shell builds that path from the category and the group folder).
 */

/**
 * @param {{ tagPath: string[] | null, storyTitle: { path: string[], name: string } | null }} found
 * @param {{ fromStories: boolean }} groupsConfig
 * @returns {{ groupPath: string[] | null, groupSource: 'tag' | 'story' | 'folder', title?: string }}
 */
function resolveGroup({ tagPath, storyTitle }, groupsConfig) {
  const story = groupsConfig.fromStories ? storyTitle : null;
  // The story gives the display name, even when a tag gives the path.
  const title = story ? { title: story.name } : {};
  if (tagPath) return { groupPath: tagPath, groupSource: 'tag', ...title };
  if (story) return { groupPath: story.path, groupSource: 'story', ...title };
  return { groupPath: null, groupSource: 'folder' };
}

module.exports = { resolveGroup };
