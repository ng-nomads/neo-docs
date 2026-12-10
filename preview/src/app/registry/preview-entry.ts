/** What the render engine knows about one library class. Written by tools/write-registry.cjs. */
export interface PreviewInput {
  name: string;
  required: boolean;
  /** The enum that the option names belong to, for example `InputTextMode`. */
  enumName?: string;
  /**
   * A required input: the value it gets when the shell sends none. An input with no default and
   * no simple control: the sample the error card shows in its fix.
   */
  sample?: unknown;
  /** The type, for the error card: inputs with no default and no simple control, and required inputs with no sample. */
  type?: string;
  /** True when the input has no default value in the source. */
  hasNoDefault?: boolean;
}

/** A component that the entry is a part of (library.json `parents`). */
export interface PreviewParent {
  id: string;
  selector: string;
  /** How they are linked: a content query, an injection, the parent template, or the parent code. */
  via: 'query' | 'inject' | 'template' | 'code';
}

export interface PreviewOutput {
  name: string;
  property: string;
}

export interface PreviewEntry {
  id: string;
  className: string;
  kind: 'component' | 'directive';
  selector: string;
  isFormControl: boolean;
  /** Set when the class is not in the public API: the local name in DEEP_TYPES. */
  deepName?: string;
  inputs: PreviewInput[];
  outputs: PreviewOutput[];
  /** The variant grid (library.json `variants`): axes and the axis that was cut to 24 cells. */
  variants?: { axes: { input: string; values: unknown[] }[]; cut: { input: string; shown: number; total: number } | null };
  /** Start values of each grid cell: the first sample set. */
  base?: Record<string, unknown>;
  /** Plain-text content of each grid cell (from the first example), for example a button label. */
  baseContent?: string;
  /** The form control value of a form component in the grid. */
  formValue?: unknown;
  /** The docs file that the error card names in its fix, relative to the neo-docs folder. */
  docsFile?: string;
  parents?: PreviewParent[];
  /** The selector of the parent that the generated host shows the entry in (render helps). */
  hostParent?: string;
  /** The `select` of each `<ng-content>` ('' for the default slot). */
  slots?: string[];
}
