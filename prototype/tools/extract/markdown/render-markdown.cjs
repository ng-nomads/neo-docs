/*
 * Renders library markdown to safe HTML plus a table of contents. Every way HTML can enter
 * (raw HTML, links, images, the code-fence language) goes through sanitize-html.cjs.
 * A ```mermaid fence stays as escaped text in `<pre class="code mermaid">`: the shell draws it
 * (js/mermaid/), and without the shell it reads as code.
 * Options of one render: `resolveLink(href)` and `resolveImage(src)` change a URL (null: no link,
 * no image), `idPrefix` goes before every heading id (guides use it, so an id never equals a shell id).
 */
const { escapeText, sanitizeRawHtml, isSafeUrl, safeLanguage } = require('./sanitize-html.cjs');
const { requireTool } = require('../../install/load-module.cjs');

const LANGUAGE_NAMES = { html: 'markup', xml: 'markup', ts: 'typescript', sh: 'bash', shell: 'bash' };
const PRISM_LANGUAGES = ['markup-templating', 'typescript', 'scss', 'bash', 'json'];

/** The class of a mermaid block in the rendered HTML (the shell and the build look for it). */
const MERMAID_BLOCK = '<pre class="code mermaid">';

/** Escapes every special character, also "&" of an entity: the diagram source must stay exact. */
const escapeSource = (text) => text.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

/** True when rendered markdown holds a mermaid block. */
const hasMermaidBlock = (html) => typeof html === 'string' && html.includes(MERMAID_BLOCK);

function renderCode(Prism, { text, lang }) {
  const cleaned = safeLanguage(lang);
  if (cleaned === 'mermaid') return `${MERMAID_BLOCK}<code class="lang-mermaid">${escapeSource(text)}</code></pre>`;
  const language = LANGUAGE_NAMES[cleaned] || cleaned;
  const grammar = Prism.languages[language];
  const body = grammar ? Prism.highlight(text, grammar, language) : escapeText(text);
  return `<pre class="code"><code class="lang-${grammar ? language : 'text'}">${body}</code></pre>`;
}

function createLinkRenderer(resolveLink) {
  return function renderLink({ href, title, tokens }) {
    const label = this.parser.parseInline(tokens);
    const target = resolveLink ? resolveLink(href) : href;
    if (!target || !isSafeUrl(target)) return label;
    const titleAttribute = title ? ` title="${escapeText(title)}"` : '';
    return `<a href="${escapeText(target)}"${titleAttribute}>${label}</a>`;
  };
}

function createImageRenderer(resolveImage) {
  return ({ href, title, text }) => {
    const source = resolveImage ? resolveImage(href) : href;
    if (!source || !isSafeUrl(source)) return escapeText(text);
    const titleAttribute = title ? ` title="${escapeText(title)}"` : '';
    return `<img src="${escapeText(source)}" alt="${escapeText(text)}" loading="lazy"${titleAttribute}>`;
  };
}

/** A heading renderer that keeps ids unique inside one file and collects the table of contents. */
function createHeadingRenderer(toc, idPrefix = '') {
  const usedIds = new Map();
  return function renderHeading({ tokens, depth, text }) {
    const base = text.toLowerCase().replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') || 'section';
    const count = usedIds.get(base) || 0;
    usedIds.set(base, count + 1);
    const id = `${idPrefix}${count ? `${base}-${count}` : base}`;
    if (depth <= 3) toc.push({ depth, text: text.replace(/[`*_]/g, ''), id });
    return `<h${depth} id="${id}">${this.parser.parseInline(tokens)}</h${depth}>`;
  };
}

/** Returns `{ html, toc }`. Heading ids are unique inside one file. */
function renderMarkdown(tools, source, options = {}) {
  const { marked, Prism } = tools;
  const renderer = new marked.Renderer();
  const toc = [];
  renderer.code = (token) => renderCode(Prism, token);
  renderer.link = createLinkRenderer(options.resolveLink);
  renderer.image = createImageRenderer(options.resolveImage);
  renderer.html = ({ text }) => sanitizeRawHtml(text);
  renderer.heading = createHeadingRenderer(toc, options.idPrefix);
  return { html: marked.parse(source, { renderer, gfm: true }), toc };
}

const renderers = new Map();

/** The renderer with marked and Prism (the neo-docs dependencies, else the repo's). One per repo: it has no state. */
function createMarkdownRenderer(repoRoot) {
  if (!renderers.has(repoRoot)) renderers.set(repoRoot, loadMarkdownRenderer(repoRoot));
  return renderers.get(repoRoot);
}

function loadMarkdownRenderer(repoRoot) {
  const { marked } = requireTool('marked', repoRoot);
  const Prism = requireTool('prismjs', repoRoot);
  PRISM_LANGUAGES.forEach((language) => requireTool(`prismjs/components/prism-${language}`, repoRoot));
  const tools = { marked, Prism };
  return { renderMarkdown: (source, options) => renderMarkdown(tools, source, options) };
}

module.exports = { createMarkdownRenderer, hasMermaidBlock, MERMAID_BLOCK };
