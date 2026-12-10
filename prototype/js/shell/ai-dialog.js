// @ts-check
/* "Use with AI": the MCP config and the tool list, in a dialog. */
import { copyText } from '../core/copy-text.js';
import { $, esc } from '../core/dom.js';
import { SITE } from '../core/site-config.js';

const AI_TOOLS = [
  ['search_components', 'Finds components by name, selector or text.'],
  ['get_component', 'Returns the inputs, outputs and slots of one component.'],
  ['get_usage', 'Returns a usage template and a host component to copy.'],
  ['get_docs', 'Returns the markdown docs next to a component.'],
  ['list_components', 'Lists every component, grouped by category.'],
];

/** The editor config. `--data` points at the data folder of this site, so the server reads the same library. */
function mcpConfig() {
  const dataUrl = new URL('data/', location.href).href;
  return { mcpServers: { [SITE.mcpServerName]: { command: 'npx', args: ['-y', SITE.mcpPackage, 'mcp', '--data', dataUrl] } } };
}

/**
 * Fills the AI dialog and makes its buttons work.
 *
 * @returns {void}
 */
export function bindAiDialog() {
  const dialog = $('#aiDialog');
  const json = JSON.stringify(mcpConfig(), null, 2);
  $('#aiConfig').innerHTML = esc(json)
    .replace(/(&quot;[^&]*?&quot;)(?=:)/g, '<span class="t-tag">$1</span>')
    .replace(/(: |\[|, |^\s+)(&quot;[^&]*?&quot;)(?=,?$|,|\])/gm, '$1<span class="t-str">$2</span>');
  $('#aiTools').innerHTML = AI_TOOLS.map(([name, text]) => `<dt>${name}</dt><dd>${esc(text)}</dd>`).join('');
  $('#aiOpen').addEventListener('click', () => dialog.showModal());
  $('#aiCopy').addEventListener('click', (event) => copyText(json, event.currentTarget, 'Config copied'));
  $('[data-close]', dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => $('#aiOpen').focus());
}
