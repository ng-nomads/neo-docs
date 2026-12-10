// Tests for site-routes.js: the addresses of a site with more than one library and the old links.
import test from 'node:test';
import assert from 'node:assert/strict';
import { librariesWith, libraryHash, oldLinkTarget, readSiteHash, slugOfSiteId, stripLibrary } from './site-routes.js';

const SLUGS = ['ui-core', 'ui-forms', 'ui-charts'];

test('readSiteHash finds the site pages', () => {
  assert.deepEqual(readSiteHash('', SLUGS), { scope: 'site', page: 'home' });
  assert.deepEqual(readSiteHash('#/', SLUGS), { scope: 'site', page: 'home' });
  assert.deepEqual(readSiteHash('#/dashboard', SLUGS), { scope: 'site', page: 'dashboard' });
  assert.deepEqual(readSiteHash('#/guides/readme', SLUGS), { scope: 'site', page: 'guides' });
});

test('readSiteHash finds a library page and keeps the local address and the query', () => {
  assert.deepEqual(readSiteHash('#/ui-core', SLUGS), { scope: 'library', slug: 'ui-core', local: '#/' });
  assert.deepEqual(readSiteHash('#/ui-forms/acme-text-field/overview', SLUGS), { scope: 'library', slug: 'ui-forms', local: '#/acme-text-field/overview' });
  assert.deepEqual(readSiteHash('#/ui-core/dashboard/list?kind=component', SLUGS), { scope: 'library', slug: 'ui-core', local: '#/dashboard/list?kind=component' });
});

test('readSiteHash marks any other address as an old link', () => {
  assert.deepEqual(readSiteHash('#/acme-button/overview', SLUGS), { scope: 'old', local: '#/acme-button/overview' });
  assert.deepEqual(readSiteHash('#/dashboard/item/component:acme-button', SLUGS), { scope: 'old', local: '#/dashboard/item/component:acme-button' });
});

test('libraryHash and stripLibrary are the inverse of each other', () => {
  assert.equal(libraryHash('ui-core', '#/acme-button/overview'), '#/ui-core/acme-button/overview');
  assert.equal(libraryHash('ui-core', '#/'), '#/ui-core');
  assert.equal(libraryHash('ui-core', ''), '#/ui-core');
  assert.equal(stripLibrary('#/ui-core/acme-button/overview', 'ui-core'), '#/acme-button/overview');
  assert.equal(stripLibrary('#/ui-core', 'ui-core'), '#/');
  assert.equal(stripLibrary('#/ui-core-extra/x', 'ui-core'), '#/ui-core-extra/x');
  assert.equal(stripLibrary('#/ui-forms/x', 'ui-core'), '#/ui-forms/x');
});

test('oldLinkTarget names the entry of an old link, or none for a page every library has', () => {
  assert.deepEqual(oldLinkTarget('#/acme-button/overview'), { entryId: 'acme-button' });
  assert.deepEqual(oldLinkTarget('#/dashboard/item/component:acme-button'), { entryId: 'acme-button' });
  assert.deepEqual(oldLinkTarget('#/dashboard/list?kind=component'), { entryId: null });
  assert.deepEqual(oldLinkTarget('#/examples/login-form'), { entryId: null });
});

test('librariesWith finds every library with the id, in site order', () => {
  const records = { 'ui-charts': [{ id: 'acme-label' }], 'ui-forms': [{ id: 'acme-label' }], 'ui-core': [{ id: 'acme-button' }] };
  assert.deepEqual(librariesWith('acme-label', records, SLUGS), ['ui-forms', 'ui-charts']);
  assert.deepEqual(librariesWith('acme-button', records, SLUGS), ['ui-core']);
  assert.deepEqual(librariesWith('acme-none', records, SLUGS), []);
});

test('slugOfSiteId reads the library of a qualified id', () => {
  assert.equal(slugOfSiteId('ui-core/component:acme-button', SLUGS), 'ui-core');
  assert.equal(slugOfSiteId('component:acme-button', SLUGS), '');
  assert.equal(slugOfSiteId('external:@angular/core/Input', SLUGS), '');
  assert.equal(slugOfSiteId('other/component:x', SLUGS), '');
});

test('libraryForRoute picks the library to load', async () => {
  const { libraryForRoute } = await import('./site-routes.js');
  assert.equal(libraryForRoute({ scope: 'library', slug: 'ui-forms', local: '#/' }, 'ui-charts', SLUGS), 'ui-forms');
  assert.equal(libraryForRoute({ scope: 'site', page: 'home' }, 'ui-charts', SLUGS), 'ui-charts', 'a site page keeps the last library of the tab');
  assert.equal(libraryForRoute({ scope: 'site', page: 'dashboard' }, '', SLUGS), 'ui-core', 'else the default library');
  assert.equal(libraryForRoute({ scope: 'site', page: 'guides' }, 'gone', SLUGS), 'ui-core', 'a removed library gives the default');
  assert.equal(libraryForRoute({ scope: 'old', local: '#/acme-label/overview' }, 'ui-core', SLUGS), null);
});
