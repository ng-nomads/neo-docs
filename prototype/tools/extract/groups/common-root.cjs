/*
 * Drops the first segment of the story group paths when all of them share it: a root such as
 * "Enterprise Components" says nothing in the tree. Only entries with a story path count.
 */

/** Changes the entries in place. An entry left with no path goes back to its folder. */
function dropCommonRoot(entries) {
  const fromStory = entries.filter((entry) => entry.groupSource === 'story');
  const roots = new Set(fromStory.map((entry) => entry.groupPath[0]));
  if (fromStory.length < 2 || roots.size !== 1) return;
  fromStory.forEach((entry) => {
    entry.groupPath = entry.groupPath.slice(1);
    if (!entry.groupPath.length) {
      entry.groupPath = null;
      entry.groupSource = 'folder';
    }
  });
}

module.exports = { dropCommonRoot };
