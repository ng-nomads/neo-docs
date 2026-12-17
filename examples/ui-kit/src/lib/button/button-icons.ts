export type ButtonIcon = 'none' | 'save' | 'add' | 'send';

/** The SVG path of each icon (Material Symbols, 24 px grid). */
export const ICON_PATHS: Record<ButtonIcon, string> = {
  none: '',
  save: 'M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7l-4-4Zm-5 16a3 3 0 1 1 0-6 3 3 0 0 1 0 6Zm3-10H5V5h10v4Z',
  add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2Z',
  send: 'M2 21 23 12 2 3v7l15 2-15 2v7Z',
};
