/**
 * The head HTML for the dev server: the theme, and the meta tag of `site.dashboard: false`. It reads
 * the config on every call, so a change of `site.theme` or `site.dashboard` applies on the next
 * reload. A config error prints once and the page gets no theme.
 */
const { themeHeadHtml } = require('../../../theme/theme-head.cjs');
const { dashboardHeadHtml } = require('../../../site-options/dashboard-option.cjs');

/** @param readConfig the function that reads the config (read-config.cjs) */
function createThemeHead(readConfig) {
  let lastMessage = null;
  return function themeHead() {
    try {
      const config = readConfig();
      const html = themeHeadHtml(config.theme) + dashboardHeadHtml(config.dashboard);
      lastMessage = null;
      return html;
    } catch (error) {
      if (error.message !== lastMessage) console.log(`neo-docs dev: ${error.message}`);
      lastMessage = error.message;
      return '';
    }
  };
}

module.exports = { createThemeHead };
