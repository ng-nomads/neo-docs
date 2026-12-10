/*
 * What the dev extract worker keeps between runs of a site with more than one library
 * (docs/MULTI-LIBRARY.md 8.2). A saved file maps to the library whose root holds it; only that library
 * is extracted again. When its export hash changes (ids, names, kinds, import paths, selectors, inputs,
 * outputs), the libraries that use it are extracted again too; else they keep their data.
 * A file outside every library root (the config, docs next to it, workspace guides) or a changed
 * library plan extracts every library. The one-shot extract (main.cjs, build, check) keeps nothing.
 *
 * It also keeps the library plan (config/library-plan.cjs): reading it walks the library folders for
 * ng-package.json files (about 5 ms on the trial). The plan is read again when the config text
 * changes, when a saved file is a workspace or package file, or when the saved files are not known.
 */
const crypto = require('crypto');
const path = require('path');

const hashOf = (value) => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');

/** The public face of a library that other libraries read: a change means its dependents extract again. */
function exportHash(entries, inventory) {
  return hashOf({
    entities: inventory.entities.map((entity) => [entity.id, entity.name, entity.kind, entity.isPublic, entity.importFrom || null, entity.exportName || null, entity.selector || null, entity.pipeName || null]),
    entries: entries.map((entry) => [entry.id, entry.className, entry.selector, entry.importFrom, entry.inputs.map((input) => [input.name, input.type]), entry.outputs.map((output) => output.name)]),
  });
}

/** A key of the plan: when it changes (a library added, an entry point, a setting), everything is extracted again. */
const planKey = (plan) => hashOf(plan.libraries.map((library) => [library.slug, library.rootDir, library.sourceDir, library.entryPoints, library.settings]));

/** Files that can change the library plan: a new or changed entry point, project or package. */
const PLAN_FILES = new Set(['ng-package.json', 'package.json', 'angular.json', 'project.json', 'pnpm-workspace.yaml']);

/** Keeps the library plan between saves; planOf returns a copy (the extract adds to dependsOn). */
function createPlanKeeper() {
  let readPlan = null; // { key, plan }
  /**
   * @param key           the config text and the options it was read with
   * @param changedFiles  the saved files of this run, or null when not known
   * @param read          reads a new plan
   */
  function planOf(key, changedFiles, read) {
    const isPlanFile = !changedFiles || changedFiles.some((file) => PLAN_FILES.has(path.basename(file)));
    if (!readPlan || readPlan.key !== key || isPlanFile) readPlan = { key, plan: read() };
    return structuredClone(readPlan.plan);
  }
  return { planOf };
}

function createSiteSession() {
  let keptPlan = null;

  const plans = createPlanKeeper();
  const kept = new Map(); // slug -> { result, exportHash }

  /** The slugs to extract in this run. */
  function dirtySlugs(plan, changedFiles) {
    const all = new Set(plan.libraries.map((library) => library.slug));
    const key = planKey(plan);
    if (keptPlan !== key || !changedFiles || plan.libraries.some((library) => !kept.has(library.slug))) {
      keptPlan = key;
      return all;
    }
    const roots = [...plan.libraries].sort((first, second) => second.rootDir.length - first.rootDir.length);
    const dirty = new Set();
    for (const file of changedFiles) {
      const owner = roots.find((library) => file.startsWith(library.rootDir + path.sep));
      if (!owner) return all;
      dirty.add(owner.slug);
    }
    return dirty;
  }

  /** Keeps the result of one library; returns true when its export hash changed. */
  function keep(slug, result) {
    const hash = exportHash(result.entries, result.inventory);
    const before = kept.get(slug);
    kept.set(slug, { result, exportHash: hash });
    return !before || before.exportHash !== hash;
  }

  return { planOf: plans.planOf, dirtySlugs, keep, resultOf: (slug) => (kept.get(slug) || {}).result || null };
}

module.exports = { createSiteSession, exportHash };
