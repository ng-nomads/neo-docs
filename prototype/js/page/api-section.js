// @ts-check
/* The API table: inputs, outputs, and slots with content queries. */

/** Escapes code text and lets it wrap after dots and bars, never inside a word. */
import { esc } from '../core/dom.js';
import { state } from '../core/library-state.js';
import { inlineMarkdown } from './page-head.js';

const codeWrap = (text) => esc(text).replace(/([.|,])/g, '$1<wbr>');
const NONE_MARK = '<span class="a-none">–</span>';

function slotRowsHtml(entry) {
  const slotRows = entry.slots.map((slot) => {
    const first = slot.select ? slot.select.split(',')[0].trim().replace(/^\[(.*)\]$/, '<span $1>') : '';
    const matches = slot.select ? esc(slot.select.split(',').map((part) => part.trim()).join(' or ')) : 'Any content without a slot';
    const use = slot.select ? `Project with <code>${esc(first)}</code> or <code>ngProjectAs</code>.` : 'Content between the tags.';
    return `<tr><td><span class="a-name">${esc(slot.select || 'Default')}</span></td><td><span class="a-type">${matches}</span></td><td></td><td class="a-doc">${use}</td></tr>`;
  });
  const queryRows = (entry.contentQueries || []).map((query) => {
    const fill = query.selector ? `Fill with <code>${esc(query.selector)}</code>${query.isMultiple ? ', one or more' : ''}.` : `Read with ${query.isMultiple ? 'contentChildren' : 'contentChild'}.`;
    return `<tr><td><span class="a-name">${esc(query.predicate)}</span><span class="a-tags">Content query</span></td><td><span class="a-type">${esc(query.name)}</span></td><td></td><td class="a-doc">${fill}</td></tr>`;
  });
  return [...slotRows, ...queryRows];
}

function memberRowHtml(member) {
  const tags = [member.required && '<span class="req">Required</span>', member.kind === 'model' && 'Two-way binding', member.fromModel && 'From model()', member.inheritedFrom && `From ${esc(member.inheritedFrom)}`, member.hostDirective && `Host directive ${esc(member.hostDirective)}`, member.deprecated && 'Deprecated', member.api === 'decorator' && `@${member.kind === 'output' ? 'Output' : 'Input'}`].filter(Boolean);
  const options = member.options && !/^["']/.test(member.type) ? `<span class="a-opts">${member.options.map(esc).join(' | ')}</span>` : '';
  const writeType = member.writeType ? `<span class="a-opts">Accepts ${codeWrap(member.writeType)}</span>` : '';
  const defaultHtml = member.kind === 'output' ? '' : member.default ? `<span class="a-def">${codeWrap(member.default)}</span>` : NONE_MARK;
  return `<tr><td><span class="a-name">${esc(member.name)}</span>${tags.length ? `<span class="a-tags">${tags.join(' · ')}</span>` : ''}</td>
    <td><span class="a-type">${codeWrap(member.type)}</span>${options}${writeType}</td><td>${defaultHtml}</td><td class="a-doc">${member.doc ? inlineMarkdown(member.doc) : NONE_MARK}</td></tr>`;
}

function apiRows(entry) {
  if (state.apiTab === 'slots') return { columns: ['Selector', 'Matches', '', 'Use'], rows: slotRowsHtml(entry) };
  const query = state.apiFilter.trim().toLowerCase();
  const isHit = (member) => !query || member.name.toLowerCase().includes(query) || (member.doc || '').toLowerCase().includes(query);
  const isOutputs = state.apiTab === 'outputs';
  return {
    columns: ['Name', isOutputs ? 'Payload' : 'Type', isOutputs ? '' : 'Default', 'Description'],
    rows: (isOutputs ? entry.outputs : entry.inputs).filter(isHit).map(memberRowHtml),
  };
}

/**
 * Draws the API table of the open tab (inputs, outputs or slots).
 *
 * @param {Entry} entry
 * @returns {string} HTML.
 */
export function apiTableHtml(entry) {
  const { columns, rows } = apiRows(entry);
  const labelled = rows.map((row) => {
    let column = 0;
    return row.replace(/<td/g, () => `<td data-label="${columns[column++] || ''}"`);
  });
  const empty = state.apiFilter ? `Nothing matches “${esc(state.apiFilter)}”.` : `This component has no ${state.apiTab}.`;
  const body = rows.length ? labelled.join('') : `<tr><td colspan="4" class="api-empty">${empty}</td></tr>`;
  return `<table class="api"><colgroup><col class="c-name"><col class="c-type"><col class="c-def"><col></colgroup>
    <thead><tr>${columns.map((column) => `<th scope="col">${column}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`;
}

/**
 * Draws the API section of the page.
 *
 * @param {Entry} entry
 * @returns {string} HTML.
 */
export function apiSectionHtml(entry) {
  const tab = (key, label, count) => `<button role="tab" aria-selected="${state.apiTab === key}" data-api-tab="${key}">${label}<span class="count">${count}</span></button>`;
  const slotCount = entry.slots.length + (entry.contentQueries || []).length;
  const filter = state.apiTab === 'slots' ? '' : `<div class="api-tools"><label class="field-sm"><span class="ms" aria-hidden="true">filter_list</span><input id="apiFilter" type="text" placeholder="Filter by name or text" aria-label="Filter ${state.apiTab}" value="${esc(state.apiFilter)}"></label></div>`;
  return `<section class="section" id="api" aria-labelledby="api-h">
    <div class="section-head"><h2 id="api-h">API</h2><span class="sub">Read from ${esc(entry.path.split('/').pop())}</span></div>
    <div class="card api-card">
      <div class="tabs api-tabs" role="tablist" aria-label="API part">${tab('inputs', 'Inputs', entry.inputs.length)}${tab('outputs', 'Outputs', entry.outputs.length)}${tab('slots', 'Slots', slotCount)}</div>
      ${filter}
      <div id="apiTable" class="api-scroll">${apiTableHtml(entry)}</div></div></section>`;
}
