/**
 * `neo-docs build --split` and `neo-docs build --cache <folder>` (docs/MULTI-LIBRARY.md 8.3, 8.4).
 *
 * --split   one complete site per library in <out>/<slug>/ (split-sites.cjs). The extract runs once
 *           for all libraries; each site then gets its own data, preview (a preview workspace of its
 *           own library, with the styles of the libraries it uses) and shell. `--library` limits which
 *           sites are built; the links still name every library (`../<slug>/`).
 * --cache   a site whose key did not change is copied from the cache instead of being built
 *           (build-cache.cjs). With --split each library has its own key, so in CI only the sites of the
 *           changed libraries (and of the libraries that use them) are built again.
 */
const fs = require('fs');
const path = require('path');
const { readConfig } = require('../../../../../preview/tools/read-config.cjs');
const { createPhaseTimer } = require('../../../profile/phase-timer.cjs');
const { buildSite, finishSite, extractSite, resetOutput, overridesOf } = require('../build-site.cjs');
const { writeSplitData } = require('./split-sites.cjs');
const { siteKey, libraryKeys, restoreEntry, storeEntry, skipOutputFolders } = require('./build-cache.cjs');

/** The folder of the extract of all libraries, below the output folder; removed at the end. */
const STAGING = '.split-staging';

const seconds = (started) => ((Date.now() - started) / 1000).toFixed(1);

/** One site, from the cache when its key is there. */
async function buildCachedSite({ siteRoot, outDir, cacheDir }) {
  const started = Date.now();
  const config = readConfig();
  skipOutputFolders(outDir, cacheDir);
  const key = siteKey(config);
  const entry = path.join(cacheDir, 'site', key);
  resetOutput(outDir);
  if (restoreEntry(entry, outDir)) {
    console.log(`neo-docs build: ${outDir} from the cache (key ${key}) in ${seconds(started)} s.`);
    return { outDir, key, isCached: true };
  }
  const result = await buildSite({ siteRoot, outDir });
  storeEntry(outDir, entry);
  console.log(`neo-docs build: stored in the cache with key ${key}.`);
  return { ...result, key, isCached: false };
}

/** One split site: its data from the extract of all libraries, then preview, shell and checks. */
async function buildOneSplitSite(config, { siteRoot, outDir, slug, stagingData, timer }) {
  const siteDir = path.join(outDir, slug);
  const dataDir = path.join(siteDir, 'data');
  writeSplitData({ stagingDir: stagingData, dataDir, slug });
  const siteConfig = { ...config, ...overridesOf(dataDir) };
  return finishSite(siteConfig, { siteRoot, outDir: siteDir, timer, slugs: [slug], variant: `split-${slug}` });
}

/**
 * @param options { siteRoot, outDir, cacheDir (none: no cache) }
 * @returns {{ outDir, built: string[], cached: string[] }}
 */
async function buildSplitSites({ siteRoot, outDir, cacheDir = null }) {
  const started = Date.now();
  const timer = createPhaseTimer('build --split');
  const config = readConfig();
  if (!config.isMultiLibrary) throw new Error('--split needs a config that finds the libraries (no "library" key); this config has one library.');
  const wanted = config.libraryPlan().libraries.map((library) => library.slug);
  skipOutputFolders(outDir, cacheDir);
  const keys = cacheDir ? libraryKeys(config) : {};
  const entryOf = (slug) => path.join(cacheDir, 'split', slug, keys[slug]);
  resetOutput(outDir);
  const cached = wanted.filter((slug) => cacheDir && restoreEntry(entryOf(slug), path.join(outDir, slug)));
  const built = wanted.filter((slug) => !cached.includes(slug));
  if (built.length) {
    const staging = path.join(outDir, STAGING);
    await extractSite(config, { outDir: staging, timer, libraryFilter: [] });
    for (const slug of built) {
      await buildOneSplitSite(config, { siteRoot, outDir, slug, stagingData: path.join(staging, 'data'), timer });
      if (cacheDir) storeEntry(path.join(outDir, slug), entryOf(slug));
    }
    fs.rmSync(staging, { recursive: true, force: true });
  }
  console.log(`neo-docs build --split: ${outDir} in ${seconds(started)} s; built: ${built.join(', ') || 'none'}; from the cache: ${cached.join(', ') || 'none'}.`);
  timer.print();
  return { outDir, built, cached, keys };
}

module.exports = { buildSplitSites, buildCachedSite };
