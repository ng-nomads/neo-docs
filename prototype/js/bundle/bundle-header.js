// @ts-check
/*
 * The "Bundle" item of the header and of the narrow menu sheet. index.html has no Bundle link: the
 * shell adds it only when the site has the analysis (bundle-load.js), so a site with the analyzer
 * off has the same header as before.
 */
import { $ } from '../core/dom.js';
import { isBundleOn } from './bundle-load.js';
import { BUNDLE_HASH } from './bundle-page.js';

/**
 * Adds the Bundle link to the header, after the Dashboard link, when the site has the analysis.
 *
 * @returns {void}
 */
export function addBundleLink() {
  const nav = $('.top-nav');
  if (!isBundleOn() || !nav || $('#bundleLink')) return;
  const link = document.createElement('a');
  link.className = 'top-link';
  link.id = 'bundleLink';
  link.href = BUNDLE_HASH;
  link.innerHTML = '<span class="top-link-text">Bundle</span>';
  nav.append(link);
}

/**
 * The Bundle item of the narrow menu sheet, or '' when the site has no analysis.
 *
 * @returns {string}
 */
export const sheetBundleHtml = () => (isBundleOn() ? `<a class="nav-switch-item" href="${BUNDLE_HASH}" data-option>Bundle</a>` : '');
