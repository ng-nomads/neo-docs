/**
 * Config `groups.folders`: puts entries that have no tag and no story into a group by their folder.
 *
 *   "folders": { "molecules": "General", "molecules/inputs": "Input", "organism/filter-panel": "Search" }
 *
 * A key is a folder relative to library.sourceDir. The longest key that holds the entry's file wins.
 * The value is the group path, with "/" between levels ("Input/Pickers").
 * Only entries whose group comes from their folder change: a tag or a story always wins.
 * A key that holds no such entry is reported, so a typo is not silent.
 */

/** True when the file `entryPath` is in the folder `folder` (or is that file). */
const isInFolder = (entryPath, folder) => entryPath === folder || entryPath.startsWith(`${folder}/`);

/**
 * Changes the entries in place.
 * @param entries the finished entries (each with `path`, `groupSource`, `groupPath`)
 * @param folders the `groups.folders` map
 * @returns {string[]} problems, one line for each key that matched nothing
 */
function mapFolders(entries, folders) {
  const keys = Object.keys(folders).sort((first, second) => second.length - first.length);
  const used = new Set();
  entries.filter((entry) => entry.groupSource === 'folder' && entry.path).forEach((entry) => {
    const key = keys.find((folder) => isInFolder(entry.path, folder));
    if (!key) return;
    used.add(key);
    entry.groupPath = folders[key].split('/').map((part) => part.trim()).filter(Boolean);
    entry.groupSource = 'folder-map';
  });
  return keys.filter((key) => !used.has(key)).sort().map((key) => `groups: the folder "${key}" in groups.folders holds no entry without a tag or story`);
}

module.exports = { mapFolders };
