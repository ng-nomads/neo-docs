#!/usr/bin/env node
/*
 * Proves the markdown rules of PLAN section 5.7 with the three review payloads (and a few more).
 * Run: npm test (node --test), or node --test <this file>
 */
const { test } = require('node:test');
const assert = require('assert');
const path = require('path');
const { createMarkdownRenderer } = require('./render-markdown.cjs');

const { readTrial, skipWithoutTrial } = require('../../test-support/trial.cjs');

if (skipWithoutTrial(test)) return;
const repoRoot = readTrial().libraryRoot;
const { renderMarkdown } = createMarkdownRenderer(repoRoot);

const CASES = [
  ['raw HTML with an event handler', 'Hi <img src=x onerror=alert(1)>'],
  ['javascript: link', '[a](javascript:alert(2))'],
  ['fence language breaks out of the class', '```"><img/src=x/onerror=alert(3)>\nx\n```'],
  ['autolink with a script scheme', '<javascript:alert(4)>'],
  ['link scheme hidden by a tab', '[a](java\tscript:alert(5))'],
  ['data: image', '![x](data:text/html;base64,PHNjcmlwdD4=)'],
  ['block of raw HTML', '<div onclick="alert(6)"><script>alert(7)</script></div>'],
  ['HTML comment that hides a tag', '<!-- <ng-content select="x"> --><a href="javascript:alert(8)">x</a>'],
];

for (const [name, source] of CASES) {
  test(name, () => {
    const { html } = renderMarkdown(source);
    assert.ok(!/<(img|script|div|a)\b[^>]*\bon\w+=/i.test(html), 'event handler attribute');
    assert.ok(!/<script/i.test(html), 'script tag');
    assert.ok(!/(href|src)="\s*(javascript|data|vbscript):/i.test(html), 'unsafe URL');
    const classValues = [...html.matchAll(/class="([^"]*)"/g)].map((match) => match[1]);
    assert.ok(classValues.every((value) => /^[\w -]*$/.test(value)), 'broken class attribute');
    assert.ok(!/<img/i.test(html), 'image from a payload');
  });
}

test('safe markdown keeps links, allowed tags and unique ids', () => {
  const safe = renderMarkdown('## Usage\n\n## Usage\n\n[site](https://example.com) <details open><summary>More</summary></details>');
  assert.deepStrictEqual(safe.toc.map((entry) => entry.id), ['usage', 'usage-1'], 'unique heading ids');
  assert.ok(safe.html.includes('<a href="https://example.com">site</a>'), 'safe link kept');
  assert.ok(safe.html.includes('<details><summary>More</summary></details>'), 'allowed tags kept without attributes');
});

const { hasMermaidBlock } = require('./render-markdown.cjs');

test('a mermaid fence keeps its source escaped exactly', () => {
  const { html } = renderMarkdown('```mermaid\nA-->B & C<D\n```');
  assert.ok(html.includes('<pre class="code mermaid"><code class="lang-mermaid">A--&gt;B &amp; C&lt;D</code></pre>'), html);
  assert.ok(renderMarkdown('```mermaid\na &amp; b\n```').html.includes('a &amp;amp; b'));
});

test('hasMermaidBlock tells a mermaid block from a plain code fence', () => {
  assert.strictEqual(hasMermaidBlock(renderMarkdown('```mermaid\nA-->B\n```').html), true);
  assert.strictEqual(hasMermaidBlock(renderMarkdown('```ts\nconst a = 1;\n```').html), false);
  assert.strictEqual(hasMermaidBlock(undefined), false);
});

test('resolveLink changes a link, null leaves only the text', () => {
  assert.ok(renderMarkdown('[go](a.md)', { resolveLink: () => '#/guides/a' }).html.includes('<a href="#/guides/a">go</a>'));
  const { html } = renderMarkdown('[go](a.md)', { resolveLink: () => null });
  assert.ok(html.includes('go') && !html.includes('<a'));
});

test('resolveImage changes an image source, null leaves only the alt text', () => {
  assert.ok(renderMarkdown('![pic](a.png)', { resolveImage: () => 'data/x.png' }).html.includes('<img src="data/x.png" alt="pic"'));
  const { html } = renderMarkdown('![pic](a.png)', { resolveImage: () => null });
  assert.ok(html.includes('pic') && !html.includes('<img'));
});

test('idPrefix goes before heading ids and table of contents ids', () => {
  const { html, toc } = renderMarkdown('# Top\n\n## Part One', { idPrefix: 'g-' });
  assert.ok(html.includes('<h1 id="g-top">') && html.includes('<h2 id="g-part-one">'));
  assert.deepStrictEqual(toc.map((entry) => entry.id), ['g-top', 'g-part-one']);
});

test('a javascript: href from resolveLink is still dropped', () => {
  const { html } = renderMarkdown('[go](a.md)', { resolveLink: () => 'javascript:alert(1)' });
  assert.ok(!html.includes('javascript') && !html.includes('<a'));
});
