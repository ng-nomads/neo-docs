/*
 * Reads the documentation group tag of a class (config `groups.tag`, default `docsGroup`):
 *   /** The filter bar.
 *    * @docsGroup Organisms/Analytics
 *    *\/
 * gives ['Organisms', 'Analytics'].
 */

/** "Organisms / Analytics" -> ['Organisms', 'Analytics']. Empty segments are dropped. */
function parseGroupPath(text) {
  return String(text || '').split('\n')[0].split('/').map((segment) => segment.trim()).filter(Boolean);
}

/** The group path from the tag on the class, or null when the class has no such tag with a value. */
function readGroupTag(typescript, classNode, tagName) {
  const tag = typescript.getJSDocTags(classNode).find((candidate) => candidate.tagName.text === tagName);
  if (!tag) return null;
  const path = parseGroupPath(typescript.getTextOfJSDocComment(tag.comment));
  return path.length ? path : null;
}

module.exports = { readGroupTag, parseGroupPath };
