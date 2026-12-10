// @ts-check
/*
 * The code of one example: the full generated component file (copy-ready, with every import) and a
 * Template tab. The HTTP mocks are not in the code; a "Mock data" list under it shows them.
 */
import { tint } from '../code-viewer/code-tint.js';
import { copyText } from '../core/copy-text.js';
import { $, esc } from '../core/dom.js';
import { LIBRARY_EXAMPLES, state } from '../core/library-state.js';

const EXAMPLE_TABS = { component: 'Component', template: 'Template' };
const MOCK_LINES = 14;

const exampleTabOf = (example) => (state.exampleTabs && state.exampleTabs[example.id]) || 'component';
const exampleCodeOf = (example, tab = exampleTabOf(example)) => (tab === 'template' ? example.html || '' : example.code || '');

/**
 * Draws the code viewer of one example, with its tabs and Copy button.
 *
 * @param {Example} example
 * @returns {string} HTML.
 */
export function exampleCodeHtml(example) {
  const current = exampleTabOf(example);
  const tabs = Object.entries(EXAMPLE_TABS).filter(([key]) => key === 'component' || example.html).map(([key, label]) =>
    `<button role="tab" aria-selected="${key === current}" data-ex-tab="${key}" data-example="${esc(example.id)}">${label}</button>`).join('');
  const code = current === 'template' ? tint(exampleCodeOf(example), 'html') : tint(exampleCodeOf(example), 'ts');
  const file = current === 'template' ? 'Template only' : `${example.className || 'Example'} · standalone component`;
  return `<div class="codeview ex-code" data-ex-code="${esc(example.id)}">
    <div class="code-bar"><div class="tabs" role="tablist" aria-label="Code of ${esc(example.title)}">${tabs}</div><span class="grow"></span>
      <span class="code-hint">${esc(file)}</span>
      <button class="btn" data-act="copy-example" data-example="${esc(example.id)}"><span class="ms" aria-hidden="true">content_copy</span><span class="lbl">Copy</span></button></div>
    <pre tabindex="0" aria-label="Code of ${esc(example.title)}"><code>${code}</code></pre></div>`;
}

function mockBodyText(body) {
  if (body === undefined || body === null) return '';
  const lines = JSON.stringify(body, null, 2).split('\n');
  return lines.length > MOCK_LINES ? [...lines.slice(0, MOCK_LINES), `  … ${lines.length - MOCK_LINES} more lines`].join('\n') : lines.join('\n');
}

function mockRequestHtml(mock) {
  const status = mock.status || 200;
  const meta = [`${status}${status >= 400 ? ' error' : ''}`, mock.delay ? `${mock.delay} ms delay` : 'no delay', mock.file ? mock.file : ''].filter(Boolean).join(' · ');
  const body = mockBodyText(mock.body);
  return `<li class="ex-mock"><div class="ex-mock-head"><span class="ex-mock-req"><b>${esc(mock.method)}</b> ${esc(mock.url)}</span><span class="ex-mock-meta${status >= 400 ? ' is-error' : ''}">${esc(meta)}</span></div>
    ${body ? `<pre class="ex-mock-body"><code>${esc(body)}</code></pre>` : ''}</li>`;
}

/**
 * Draws the list of mock data of one example.
 *
 * @param {Example} example
 * @returns {string} HTML.
 */
export function exampleMocksHtml(example) {
  if (!example.mocks || !example.mocks.length) return '';
  return `<div class="ex-mocks"><h4><span class="ms" aria-hidden="true">dns</span>Mock data</h4>
    <p class="ex-mocks-lead">The docs answer these requests in the preview. No real server is called. Your app calls its own API.</p>
    <ul>${example.mocks.map(mockRequestHtml).join('')}</ul></div>`;
}

/**
 * Clicks on example tabs and Copy. Returns true when handled.
 *
 * @param {HTMLElement} target The button or link that the user clicked.
 * @returns {boolean}
 */
export function onExampleClick(target) {
  const example = LIBRARY_EXAMPLES.get(target.dataset.example || '');
  if (!example) return false;
  if (target.dataset.exTab) {
    state.exampleTabs = { ...(state.exampleTabs || {}), [example.id]: target.dataset.exTab };
    const view = $(`[data-ex-code="${CSS.escape(example.id)}"]`);
    if (view) view.outerHTML = exampleCodeHtml(example);
    $(`[data-ex-tab="${target.dataset.exTab}"][data-example="${CSS.escape(example.id)}"]`)?.focus();
    return true;
  }
  if (target.dataset.act === 'copy-example') { copyText(exampleCodeOf(example), target); return true; }
  return false;
}
