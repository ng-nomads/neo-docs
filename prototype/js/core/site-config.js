// @ts-check
/* Values that belong to this library and this site. Other files read them from here. */

export const SITE = {
  /** The page that opens when the address has no component id. */
  defaultId: 'acme-text-input',

  /** The selector prefix of the library. Search and the code viewer ignore it ("button" finds the button). */
  selectorPrefix: 'acme-',

  /** Top folders of the library, with the label and order in the header menu. */
  categories: {
    atoms: { label: 'Atoms', order: 1 },
    molecules: { label: 'Molecules', order: 2 },
    organism: { label: 'Organisms', order: 3 },
    directives: { label: 'Directives', order: 4 },
    'old-components-which-need-migration': { label: 'Needs migration', order: 5 },
  },

  /** Extra help above the content editor, per component. */
  contentHints: {
    'acme-text-input': ' The error text shows when the value is not valid: clear the field.',
  },

  /**
   * Elements from other packages that a directive selector needs, for example
   * `mat-calendar[acmeWeekNumberColumn]`. The code viewer imports them.
   */
  externalElements: {
    'mat-calendar': { name: 'MatDatepickerModule', module: '@angular/material/datepicker' },
  },

  /**
   * The MCP server package for the "Use with AI" dialog: always the scoped name with a pinned version.
   * `npx neo-docs` would download an unrelated package with that name.
   */
  mcpPackage: '@ng-nomads/neo-docs@1.0.0',
  mcpServerName: 'neo-docs',
};
