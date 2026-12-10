// @ts-check
/* Restrained syntax colour: tags and keywords in the accent, strings quiet, comments muted. */
import { esc } from '../core/dom.js';

/**
 * Wraps the parts of a code text in spans, so CSS can colour them.
 *
 * @param {string} code
 * @param {string} language "html" or "ts".
 * @returns {string} HTML.
 */
export function tint(code, language) {
  const escaped = esc(code);
  if (language === 'html') {
    return escaped.replace(/(&lt;\/?)([\w-]+)([\s\S]*?)(\/?&gt;)/g, (_, start, tag, rest, end) =>
      `<span class="t-pun">${start}</span><span class="t-tag">${tag}</span>${rest.replace(/(&quot;[^&]*?&quot;|&quot;.*?&quot;)/g, '<span class="t-str">$1</span>')}<span class="t-pun">${end}</span>`);
  }
  return escaped
    .replace(/(\/\/[^\n]*)/g, '<span class="t-com">$1</span>')
    .replace(/(&#39;[^&\n]*?&#39;)/g, '<span class="t-str">$1</span>')
    .replace(/\b(import|from|export|class|protected|readonly|void|const|return|new)\b(?![^<]*<\/span>)/g, '<span class="t-key">$1</span>')
    .replace(/(@Component)/g, '<span class="t-key">$1</span>');
}
