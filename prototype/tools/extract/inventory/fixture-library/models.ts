/* Inventory test fixture: models. Not part of any library. */

/** A base for rows. */
export interface BaseRow {
  id: string;
}

/** One table row. */
export interface Row extends BaseRow {
  title: string;
  size?: Size;
  owner: Owner;
  pick(tone: Tone): boolean;
}

/** The owner of a row. */
export class Owner {
  name = '';
  /** @deprecated Use name. */
  label(): string {
    return this.name;
  }
}

/** @deprecated Use Size. */
export type Tone = 'calm' | 'loud';

export enum Size {
  Small = 'small',
  Large = 'large',
}

/** Not exported from the public API. */
export interface HiddenModel {
  rows: Row[];
}

export const ROW_LIMIT = 10;

export function makeRow(id: string): Row {
  return { id, title: id, owner: new Owner() };
}
