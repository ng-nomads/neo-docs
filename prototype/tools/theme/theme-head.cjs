/** The theme part of the page head: the tokens as CSS and the script that picks the theme. */
const { themeCss } = require('./theme-css.cjs');
const { themeScript } = require('./theme-script.cjs');

/** The comment in index.html that this HTML replaces. */
const THEME_PLACEHOLDER = '<!-- neo-docs:theme -->';

/**
 * @param theme the result of readThemeConfig
 * @returns the HTML for the page head
 */
function themeHeadHtml(theme) {
  return `<style id="neo-theme">\n${themeCss(theme)}\n</style>\n<script>${themeScript(theme)}</script>`;
}

/** The page with the theme in its head. The page stays as it is when it has no placeholder. */
function withThemeHead(html, theme) {
  return html.replace(THEME_PLACEHOLDER, () => themeHeadHtml(theme));
}

module.exports = { themeHeadHtml, withThemeHead, THEME_PLACEHOLDER };
