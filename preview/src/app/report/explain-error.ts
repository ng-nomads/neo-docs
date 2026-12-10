import { PreviewEntry, PreviewInput, PreviewParent } from '../registry/preview-entry';
import { reasonOf, RenderError } from './render-error-log';

/**
 * What the card says, in plain words: the reason, the input or service at fault, the fix with a
 * snippet for the docs file, and the parent to look at. The raw error goes in a fold.
 */
export interface Explanation {
  tone: 'error' | 'info';
  title: string;
  reason: string;
  fix?: string;
  snippet?: string;
  parent?: PreviewParent;
  raw?: string;
}

export interface ExplainRequest {
  entry: PreviewEntry;
  errors: RenderError[];
  status: 'error' | 'empty' | 'warn';
  /** The input values that the shell set. */
  args: Record<string, unknown>;
  content: string;
}

/** The parents that show the entry. Query and inject parents first: the entry sits inside them. */
const parentOf = (entry: PreviewEntry): PreviewParent | undefined => entry.parents?.[0];
const docsFileOf = (entry: PreviewEntry): string => entry.docsFile || 'the docs file of this component';

/** A value for the snippet: the sample, else an empty value of the right shape. */
function snippetValue(input: PreviewInput): unknown {
  if (input.sample !== undefined) return input.sample;
  if (/\[\]$|^Array</.test(input.type ?? '')) return [];
  return {};
}

/** Inputs with no value that the component may read: no default, no simple control, not set by the shell. */
export function unsetInputs(entry: PreviewEntry, args: Record<string, unknown>): PreviewInput[] {
  return entry.inputs.filter((input) => input.hasNoDefault && input.type && args[input.name] === undefined);
}

function argsSnippet(entry: PreviewEntry, inputs: PreviewInput[]): string {
  const args = Object.fromEntries(inputs.map((input) => [input.name, snippetValue(input)]));
  return JSON.stringify({ component: entry.className, args }, null, 2);
}

const named = (input: PreviewInput) => `\`${input.name}\` (${input.type ?? 'unknown'})`;

/** A required input that the docs cannot make a sample for (NG0950). */
function explainRequired(entry: PreviewEntry, error: RenderError): Omit<Explanation, 'raw'> | null {
  const name = /Input "([^"]+)" is required/.exec(error.message)?.[1];
  const input = entry.inputs.find((candidate) => candidate.name === name);
  if (!input) return null;
  const parent = parentOf(entry);
  const reason = `${named(input)} is a required input, and the docs cannot make a sample of its type.`;
  if (parent) return { tone: 'info', title: `Part of <${parent.selector}>`, reason: `${reason} <${parent.selector}> gives it.`, parent };
  return { tone: 'error', title: `\`${input.name}\` has no value`, reason, fix: `Give a value in ${docsFileOf(entry)}:`, snippet: argsSnippet(entry, [input]) };
}

/** A missing service or token (NG0201). */
function explainProvider(entry: PreviewEntry, error: RenderError): Omit<Explanation, 'raw'> {
  const token = /No provider (?:found )?for `?_?([\w$]+)/.exec(error.message)?.[1] ?? 'a service';
  const parent = parentOf(entry);
  const isTemplate = token === 'TemplateRef';
  const reason = isTemplate ? 'This directive goes on an <ng-template>.' : `It needs \`${token}\`, and nothing in the preview gives it.`;
  if (parent) return { tone: 'info', title: `Part of <${parent.selector}>`, reason: `${reason} It works inside <${parent.selector}>.`, parent };
  return { tone: 'error', title: `\`${token}\` is missing`, reason, fix: `Show it in an example (*.examples.md) inside the component that gives \`${token}\`, or add a stand-in to the preview stubs file (config preview.stubs).` };
}

function explainError(request: ExplainRequest, error: RenderError): Omit<Explanation, 'raw'> {
  const { entry, args } = request;
  if (error.code === 'NG0950') {
    const required = explainRequired(entry, error);
    if (required) return required;
  }
  if (error.code === 'NG0201') return explainProvider(entry, error);
  const unset = unsetInputs(entry, args);
  if (unset.length && /undefined|null/.test(error.message)) {
    const title = unset.length === 1 ? `\`${unset[0].name}\` has no value` : `${unset.length} inputs have no value`;
    const reason = `The component reads ${unset.map(named).join(', ')} before it has a value.`;
    return { tone: 'error', title, reason, fix: `Give a value in ${docsFileOf(entry)}:`, snippet: argsSnippet(entry, unset) };
  }
  const parent = parentOf(entry);
  if (parent) return { tone: 'info', title: `Part of <${parent.selector}>`, reason: `${reasonOf(error)} It works inside <${parent.selector}>.`, parent };
  return { tone: 'error', title: 'The component threw an error', reason: reasonOf(error), fix: `Check the input values in the notes, or give start values in ${docsFileOf(entry)}.` };
}

/** "Renders nothing until …": content, a value, or its parent. */
function explainEmpty(request: ExplainRequest): Explanation {
  const { entry, args, content } = request;
  const unset = unsetInputs(entry, args);
  const parent = parentOf(entry);
  const slots = entry.slots ?? [];
  if (slots.length && !content.trim()) {
    const sample = slots.map((select) => (select ? `<div ${select.replace(/^\[|\]$/g, '')}>…</div>` : '…')).join('');
    const snippet = JSON.stringify({ component: entry.className, content: sample }, null, 2);
    return { tone: 'info', title: 'Renders nothing until it gets content', reason: 'It shows only the content that you put inside it.', fix: `Give sample content in ${docsFileOf(entry)}:`, snippet };
  }
  if (unset.length) {
    return { tone: 'info', title: `Renders nothing until \`${unset[0].name}\` has a value`, reason: `It needs ${unset.map(named).join(', ')}.`, fix: `Give a value in ${docsFileOf(entry)}:`, snippet: argsSnippet(entry, unset) };
  }
  if (parent) return { tone: 'info', title: `Renders nothing on its own`, reason: `It is a part of <${parent.selector}>.`, parent };
  return { tone: 'info', title: 'Renders nothing until it opens', reason: 'It may show only after a user action (an overlay, a menu or a dialog), or with other input values.' };
}

/** The card for a failed or empty render. */
export function explainRender(request: ExplainRequest): Explanation {
  if (request.status === 'empty') return explainEmpty(request);
  const error = request.errors[0];
  if (!error) return { tone: 'error', title: 'This component did not render', reason: 'The preview has no details.' };
  const explained = explainError(request, error);
  const title = request.status === 'warn' ? `Rendered with errors: ${explained.title}` : explained.title;
  return { ...explained, title, raw: `${error.code}: ${error.message}` };
}
