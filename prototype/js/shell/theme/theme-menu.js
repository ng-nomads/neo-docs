// @ts-check
/*
 * The theme menu of the header: Light, Dark or Auto (follow the system), and the accent colour.
 * The config of the library sets the default (the head script reads it before the first paint and
 * sets window.NEO_THEME); the choice of the viewer is saved in localStorage ("neo-theme",
 * "neo-accent") and wins over the default.
 */
import { $, closest, esc } from '../../core/dom.js';
import { closePopup, isPopupOpen, showPopup } from '../../core/popup/popup.js';

/** @typedef {{ id: string, label: string, light: string, dark: string }} AccentSwatch */

const MODES = [
  { id: 'light', label: 'Light', icon: 'light_mode' },
  { id: 'dark', label: 'Dark', icon: 'dark_mode' },
  { id: 'auto', label: 'Auto', icon: 'contrast' },
];
const SYSTEM_DARK = matchMedia('(prefers-color-scheme: dark)');
const root = document.documentElement;

/** The theme from the head script; a page with no head script gets Auto and no accent choice. */
const THEME = window.NEO_THEME || { mode: 'auto', accent: 'site', siteLabel: 'Default', isAccentLocked: true, presets: [] };

function save(key, value) {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* Storage can be blocked; the theme still works. */ }
}

const modeOf = () => root.dataset.themeMode || THEME.mode;
const accentOf = () => root.dataset.accent || 'site';

function applyMode(mode) {
  root.dataset.themeMode = mode;
  root.dataset.theme = mode === 'dark' || (mode === 'auto' && SYSTEM_DARK.matches) ? 'dark' : 'light';
  const button = $('#themeOpen');
  $('.ms', button).textContent = MODES.find((one) => one.id === mode).icon;
}

/** The accents to offer: the library default first; a preset that is the same colour as the default is left out. */
function accentChoices() {
  const [site, ...presets] = /** @type {AccentSwatch[]} */ (THEME.presets);
  if (!site) return [];
  const others = presets.filter((preset) => preset.light !== site.light || preset.dark !== site.dark);
  return [{ ...site, label: `${site.label} (default)` }, ...others];
}

function radioHtml(group, id, label, isChecked, leading) {
  return `<button type="button" role="menuitemradio" class="theme-option" data-option data-${group}="${esc(id)}" aria-checked="${isChecked}" tabindex="-1">
    ${leading}<span class="theme-label">${esc(label)}</span><span class="ms theme-tick" aria-hidden="true">${isChecked ? 'check' : ''}</span></button>`;
}

function swatchHtml(swatch) {
  return `<span class="theme-swatch" aria-hidden="true" style="--swatch-light: ${esc(swatch.light)}; --swatch-dark: ${esc(swatch.dark)}"></span>`;
}

function menuHtml() {
  const modes = MODES.map((mode) => radioHtml('mode', mode.id, mode.label, mode.id === modeOf(), `<span class="ms" aria-hidden="true">${mode.icon}</span>`)).join('');
  const accents = THEME.isAccentLocked ? [] : accentChoices();
  const accentHtml = accents.length
    ? `<div class="theme-sep" role="separator"></div><div role="group" aria-labelledby="themeAccentHead"><p class="theme-head" id="themeAccentHead">Accent colour</p>
      ${accents.map((swatch) => radioHtml('accent', swatch.id, swatch.label, swatch.id === accentOf(), swatchHtml(swatch))).join('')}</div>`
    : '';
  return `<div role="group" aria-labelledby="themeModeHead"><p class="theme-head" id="themeModeHead">Appearance</p>${modes}</div>${accentHtml}`;
}

function openMenu() {
  const panel = $('#themePanel');
  panel.innerHTML = menuHtml();
  showPopup({ trigger: $('#themeOpen'), panel }, 'current');
}

function onMenuClick(event) {
  const option = closest(event.target, '.theme-option');
  if (!option) return;
  if (option.dataset.mode) { applyMode(option.dataset.mode); save('neo-theme', option.dataset.mode); }
  if (option.dataset.accent) { root.dataset.accent = option.dataset.accent; save('neo-accent', option.dataset.accent === 'site' ? null : option.dataset.accent); }
  const key = option.dataset.mode ? `[data-mode="${option.dataset.mode}"]` : `[data-accent="${option.dataset.accent}"]`;
  $('#themePanel').innerHTML = menuHtml();
  $(`#themePanel ${key}`).focus();
}

/**
 * Makes the theme menu work and keeps Auto in step with the system setting.
 *
 * @returns {void}
 */
export function startTheme() {
  applyMode(modeOf());
  if (!root.dataset.accent) root.dataset.accent = 'site';
  $('#themeOpen').addEventListener('click', () => (isPopupOpen($('#themeOpen')) ? closePopup() : openMenu()));
  $('#themePanel').addEventListener('click', onMenuClick);
  SYSTEM_DARK.addEventListener('change', () => { if (modeOf() === 'auto') applyMode('auto'); });
}
