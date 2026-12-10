/*
 * The export fields of an entry (library.json) or an inventory record (inventory.json), from the
 * winning export of its declaration (read-public-api.cjs). Optional fields only when they say
 * something, so the data of a library with one entry point does not change:
 *   importFrom        the entry point to import it from (`@ng-nomads/ui-core/icons`);
 *   entryPoint        the sub-path of a secondary entry point (`icons`); left out for the primary;
 *   alsoExportedFrom  the other entry points that export it, also of other libraries; left out when none.
 */

/**
 * @param found    the export of the declaration (publicApi.exportOf), or null
 * @param subPath  the sub-path of the entry point that owns the file: `entryPoint` of a declaration that is not exported
 */
function exportFields(found, subPath = '') {
  if (!found) return subPath ? { entryPoint: subPath } : {};
  return {
    importFrom: found.importFrom,
    ...(found.entryPoint.subPath ? { entryPoint: found.entryPoint.subPath } : {}),
    ...(found.alsoExportedFrom.length ? { alsoExportedFrom: found.alsoExportedFrom } : {}),
  };
}

module.exports = { exportFields };
