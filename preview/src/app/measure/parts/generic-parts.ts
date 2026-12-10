/**
 * Parts that the preview finds in ANY component, by tag, role or ARIA attribute. The shell uses them
 * when the component has no sidecar selector for a part (PLAN.md 5.4 anatomy.parts). Sidecar
 * selectors always win. When no part is found, the note points at the component box (`root`).
 */
export const GENERIC_PARTS: Record<string, string> = {
  label: 'label, legend, mat-label, [role="heading"], h1, h2, h3, h4, h5, h6',
  input: 'input:not([type="hidden"]), textarea, select, [contenteditable="true"], [role="textbox"], [role="combobox"], [role="spinbutton"], [role="slider"]',
  icon: 'mat-icon, svg, [role="img"], [data-mat-icon-type], [aria-hidden="true"][class*="icon"]',
  hint: 'mat-hint, [role="note"], [role="tooltip"], [aria-live="polite"]',
  error: 'mat-error, [role="alert"], [aria-invalid="true"]',
  button: 'button, [role="button"], a[href]',
  choice: '[role="checkbox"], [role="radio"], [role="switch"], [role="option"], [role="tab"], input[type="checkbox"], input[type="radio"]',
  list: '[role="list"], [role="listbox"], [role="grid"], [role="table"], table, ul, ol',
};

/** The selectors to measure: the generic ones, replaced by the sidecar ones with the same name. */
export function partSelectors(fromSidecar: Record<string, string>): Record<string, string> {
  return { ...GENERIC_PARTS, ...fromSidecar };
}
