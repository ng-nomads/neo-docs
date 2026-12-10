/**
 * Multi-library check, part 1: the libraries home, the switcher, the library routes and the old
 * links (unique id: new address; id in two libraries: the chooser), the phone menu row, and the
 * one-library site (no prefix, no switcher).
 */

/** Opens an address and waits until the shell has drawn the page. */
async function openPage(page, url) {
  await page.goto(url);
  await page.waitForSelector('#page h1', { timeout: 20000 });
  await page.waitForTimeout(200);
}

async function checkHome(page, { base, report }) {
  await openPage(page, `${base}#/`);
  const rows = await page.$$eval('.lib-row', (all) => all.map((row) => row.querySelector('.lib-row-title a')?.textContent?.trim()));
  report.check('the libraries home lists every library', rows.length === 3 && rows.includes('@ng-nomads/ui-forms'), rows.join(', '));
  const guides = await page.$$eval('.lib-guide', (all) => all.length);
  report.check('the libraries home lists the workspace guides', guides > 0, `${guides} guides`);
  const label = await page.textContent('#libSwitchOpen');
  report.check('the switcher shows "All libraries" on a site page', /All libraries/.test(label || ''), label);
}

async function checkSwitcher(page, { base, report }) {
  await openPage(page, `${base}#/ui-core/nn-button/overview`);
  await page.click('#libSwitchOpen');
  const options = await page.$$eval('#libSwitchList .lib-option', (all) => all.map((one) => one.textContent.replace(/\s+/g, ' ').trim()));
  report.check('the switcher list has "All libraries" first, then each library', options.length === 4 && /^All libraries/.test(options[0]), options.map((one) => one.slice(0, 24)).join(' | '));
  report.check('a switcher row shows version and component count', options.some((one) => /@ng-nomads\/ui-forms\s*v0\.4\.0.*2 components/.test(one)), options[2]);
  await Promise.all([page.waitForEvent('load'), page.click('#libSwitchList .lib-option[href^="#/ui-forms"]')]);
  await page.waitForSelector('#page h1');
  const label = await page.textContent('#libSwitchOpen');
  report.check('choosing a library opens it', page.url().includes('#/ui-forms') && /@ng-nomads\/ui-forms/.test(label || ''), page.url());
  await page.click('#navOpen');
  await page.waitForSelector('.nav-panel .nav-link');
  const menu = await page.$$eval('.nav-panel .nav-link', (all) => all.map((one) => one.getAttribute('href')));
  report.check('the Components menu links stay in the library', menu.length > 0 && menu.every((href) => href.startsWith('#/ui-forms/')), menu.join(' '));
}

async function checkRoutes(page, { base, report }) {
  await openPage(page, `${base}#/ui-forms/nn-text-field/overview`);
  const title = await page.textContent('#page h1');
  const crumb = await page.textContent('.crumbs [data-act="open-switcher"]').catch(() => '');
  report.check('a library address opens the page of that library', /Text field/.test(title || '') && /@ng-nomads\/ui-forms/.test(crumb || ''), `${title} / ${crumb}`);
  const frameSource = await page.getAttribute('[data-live-frame]', 'src', { timeout: 10000 }).catch(() => '');
  report.check('the live preview frame of a library page carries lib=<slug>', /[?&]lib=ui-forms(&|$)/.test(frameSource || ''), frameSource);
  await openPage(page, `${base}#/nn-text-field/overview`);
  report.check('an old link with a unique id goes to the new address', page.url().endsWith('#/ui-forms/nn-text-field/overview'), page.url());
  await openPage(page, `${base}#/nn-label/overview`);
  const choices = await page.$$eval('.lib-chooser a', (all) => all.map((one) => one.getAttribute('href')));
  report.check('an old link with an id in two libraries shows the chooser', choices.length === 2 && choices.every((href) => /^#\/ui-(forms|charts)\/nn-label\/overview$/.test(href)), choices.join(' '));
}

async function checkPhone(browser, { base, report }) {
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await openPage(phone, `${base}#/ui-core/nn-button/overview`);
  const isHeaderSwitchShown = await phone.isVisible('#libSwitchOpen');
  await phone.click('#navOpen');
  await phone.click('#libSheetOpen');
  const options = await phone.$$eval('#libSheetList .lib-option', (all) => all.map((one) => one.getBoundingClientRect().height));
  report.check('on a phone the library row is the top of the menu sheet', !isHeaderSwitchShown && options.length === 4 && options.every((height) => height >= 48), `${options.length} rows, heights ${options.map(Math.round).join(',')}`);
  await phone.close();
}

async function checkOneLibrary(page, { oneBase, report }) {
  await openPage(page, `${oneBase}#/dashboard`);
  const hasSwitch = await page.isVisible('#libSwitchOpen');
  const crumb = await page.$('.crumbs [data-act="open-switcher"]');
  const links = await page.$$eval('a[href^="#/"]', (all) => all.map((one) => one.getAttribute('href')).filter((href) => /^#\/(ui-|libraries)/.test(href)));
  report.check('a site with one library has no switcher and no prefix', !hasSwitch && !crumb && !links.length && page.url().endsWith('#/dashboard'), `switch ${hasSwitch}, prefixed links ${links.length}`);
}

module.exports = { openPage, checkHome, checkSwitcher, checkRoutes, checkPhone, checkOneLibrary };
