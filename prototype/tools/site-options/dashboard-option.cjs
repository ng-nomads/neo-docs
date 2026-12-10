/**
 * The `site.dashboard` option: true (default) or false.
 *
 *   "site": { "dashboard": false }
 *
 * When it is false:
 * - the page head gets `<meta name="neo-dashboard" content="off">`. The shell reads it: no route
 *   `#/dashboard`, no "Technical implementation details" section, no inventory in the search;
 * - the built page has no "Dashboard" link in the header;
 * - the build does not ship the inventory (data/inventory.js and data/inventory.json).
 * A wrong value stops the dev server or the build with one sentence that names the key.
 */

/** The meta tag that turns the dashboard off in the shell (js/dashboard/dashboard-option.js reads it). */
const DASHBOARD_OFF_META = '<meta name="neo-dashboard" content="off">';

/** The header link and the comment line above it in index.html. */
const HEADER_LINK = /[ \t]*<!-- Dashboard:[^\n]*-->\n?|[ \t]*<a class="top-link" id="dashboardLink"[^>]*>[\s\S]*?<\/a>\n?/g;

/**
 * @param raw the `site.dashboard` value of the config
 * @returns {boolean} true when the site shows the dashboard
 */
function readDashboardOption(raw) {
  if (raw === undefined) return true;
  if (typeof raw !== 'boolean') throw new Error('site.dashboard must be true or false.');
  return raw;
}

/**
 * The head HTML for the option: the meta tag when the dashboard is off, else nothing.
 * @param {boolean} isOn
 * @returns {string}
 */
function dashboardHeadHtml(isOn) {
  return isOn ? '' : `\n${DASHBOARD_OFF_META}`;
}

/**
 * The built page for the option. On: the page as it is. Off: the meta tag in the head and no
 * Dashboard link in the header.
 * @param {string} html
 * @param {boolean} isOn
 * @returns {string}
 */
function withDashboardOption(html, isOn) {
  if (isOn) return html;
  return html.replace(HEADER_LINK, '').replace('</head>', `${DASHBOARD_OFF_META}\n</head>`);
}

module.exports = { readDashboardOption, dashboardHeadHtml, withDashboardOption, DASHBOARD_OFF_META };
