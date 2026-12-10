/*
 * Strict rules for HTML that comes from library markdown. Markdown is written by any contributor and
 * shows on the docs origin, so it is untrusted (PLAN section 5.7).
 * - Raw HTML: a short list of tags stays, with every attribute removed. Every other tag becomes text.
 * - URLs: only http, https, mailto and relative URLs.
 */
const ALLOWED_TAGS = new Set([
  'b', 'i', 'em', 'strong', 'code', 'kbd', 'sub', 'sup', 'br', 'hr', 'p', 'ul', 'ol', 'li',
  'details', 'summary', 'blockquote', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'pre',
]);
const TAG = /<(\/?)([a-zA-Z][\w-]*)\b[^>]*>/g;
const ENTITY = /^&(#\d+|#x[\da-f]+|[a-z]+);/i;

/** Escapes text for HTML. A valid entity such as `&nbsp;` is kept. */
function escapeText(text) {
  return text.replace(/[&<>"']/g, (character, offset) => {
    if (character === '&' && ENTITY.test(text.slice(offset))) return '&';
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
  });
}

/** Keeps allowed tags (with no attributes) and turns everything else into text. */
function sanitizeRawHtml(html) {
  const withoutComments = html.replace(/<!--[\s\S]*?(-->|$)/g, '');
  let result = '';
  let last = 0;
  for (const match of withoutComments.matchAll(TAG)) {
    result += escapeText(withoutComments.slice(last, match.index));
    const [tag, slash, name] = match;
    const lowerName = name.toLowerCase();
    result += ALLOWED_TAGS.has(lowerName) ? `<${slash}${lowerName}>` : escapeText(tag);
    last = match.index + tag.length;
  }
  return result + escapeText(withoutComments.slice(last));
}

/** True for http, https, mailto and relative URLs. Browsers drop control characters, so we do too. */
function isSafeUrl(url) {
  const compact = String(url || '').replace(/[\u0000- \u007f]/g, '').toLowerCase();
  const scheme = compact.match(/^([a-z][a-z\d+.-]*):/);
  if (!scheme) return true;
  return ['http', 'https', 'mailto'].includes(scheme[1]);
}

/** Only `[\w-]` characters, so the language can go into a class attribute. */
const safeLanguage = (language) => String(language || '').toLowerCase().split(/\s/)[0].replace(/[^\w-]/g, '');

module.exports = { escapeText, sanitizeRawHtml, isSafeUrl, safeLanguage };
