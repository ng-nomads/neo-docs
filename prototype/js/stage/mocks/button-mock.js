// @ts-check
/* A faithful HTML mock of acme-button: variants, sizes, icons, loading and badge. */
import { esc } from '../../core/dom.js';
import { textInputMock } from './text-input-mock.js';

function buttonMock(entry, value, projected) {
  const variant = value.variant || 'filled';
  const size = { xs: 's-xs', sm: 's-sm', lg: 's-lg' }[value.size] || '';
  const isIconOnly = /^(icon|fab|mini-fab)$/.test(variant);
  const extra = (projected.slots.default || []).join(' ');
  const label = isIconOnly ? '' : `<span data-part="label">${esc(value.name)}</span>${extra ? `<span class="mock-proj">${esc(extra)}</span>` : ''}`;
  const lead = value.loading ? '<span class="spin btn-spin"></span>'
    : value.icon || isIconOnly ? `<span class="ms" data-part="icon" aria-hidden="true">${esc(value.icon || 'add')}</span>` : '';
  const trail = value.trailingIcon && !isIconOnly ? `<span class="ms" data-part="icon-trailing" aria-hidden="true">${esc(value.trailingIcon)}</span>` : '';
  const badge = value.hasBadge ? `<span class="badge" data-part="badge">${esc(value.badgeData ?? '')}</span>` : '';
  return `<button class="m3-btn v-${esc(variant)} ${size} ${lead ? 'has-icon' : ''}" data-part="button" data-act="click" ${value.disabled || value.loading ? 'disabled' : ''} aria-label="${esc(value.name || value.icon)}">${lead}${label}${trail}${badge}</button>`;
}

/** Components with a faithful mock. The rest get the placeholder card. */
export const MOCKS = { 'acme-text-input': textInputMock, 'acme-button': buttonMock };
