// @ts-check
/*
 * The `site.dashboard` option on the page. The tools put `<meta name="neo-dashboard" content="off">`
 * in the head when the config turns the dashboard off (tools/site-options/dashboard-option.cjs).
 * Then the shell has no dashboard route, no "Technical implementation details" section and no
 * inventory in the search, and the static build ships no inventory.
 */

/**
 * Tells if the site shows the dashboard and the inventory views.
 *
 * @returns {boolean}
 */
export const isDashboardOn = () => document.querySelector('meta[name="neo-dashboard"][content="off"]') === null;

/**
 * Removes the dashboard links of the header when the option is off. The build removes the main
 * link from the page itself; the dev server and the narrow menu need this.
 *
 * @returns {void}
 */
export function hideDashboardLinks() {
  if (isDashboardOn()) return;
  document.querySelectorAll('#dashboardLink, a.nav-link[href="#/dashboard"]').forEach((link) => link.remove());
  document.querySelector('a.brand')?.setAttribute('href', '#/');
}
