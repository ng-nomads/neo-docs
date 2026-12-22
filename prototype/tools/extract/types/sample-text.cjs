/*
 * The text part of a render sample: a sentence from a field name, the singular of a list name, and
 * a string value that fits the field name.
 */

/** "primaryLabel" -> "Primary label". */
function sentenceOf(name) {
  const words = String(name).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** "items" -> "item": the name of one element of a list. */
const singularOf = (name) => (name ? String(name).replace(/ies$/, 'y').replace(/s$/, '') : name);

/** A string that fits the field name. Media fields stay empty, so no broken picture or icon fetch shows. */
function makeText(settings, name, index) {
  const suffix = index === undefined ? '' : ` ${index + 1}`;
  if (!name) return `${settings.string}${suffix}`;
  if (/svg|(image|img|src|url|avatar|thumbnail|picture|photo)$/i.test(name)) return '';
  if (/icon$/i.test(name)) return 'info';
  if (/(href|link)$/i.test(name)) return '#';
  if (/(^|[a-z])(id|key|uid)$/i.test(name)) return `${sentenceOf(name).toLowerCase().replace(/ /g, '-')}-${index === undefined ? 1 : index + 1}`;
  return `${sentenceOf(name)}${suffix}`;
}

module.exports = { sentenceOf, singularOf, makeText };
