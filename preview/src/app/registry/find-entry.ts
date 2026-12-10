import { Type } from '@angular/core';
import * as LIBRARY from '../../../generated/library-api';

import { DEEP_TYPES, ENTRIES } from '../../../generated/registry-entries';
import { PreviewEntry, PreviewInput } from './preview-entry';

const PUBLIC_API = LIBRARY as unknown as Record<string, unknown>;

/** Finds the entry by class name (`?entry=<className>`) or by entry id. */
export function findEntry(key: string | null): PreviewEntry | undefined {
  if (!key) return undefined;
  return ENTRIES.find((entry) => entry.className === key || entry.id === key);
}

/** The class of the entry, from the public API or from its deep import. */
export function typeOf(entry: PreviewEntry): Type<unknown> | undefined {
  const found = entry.deepName ? DEEP_TYPES[entry.deepName] : PUBLIC_API[entry.className];
  return typeof found === 'function' ? (found as Type<unknown>) : undefined;
}

/** Option names of an enum input become the enum value: 'KEY' -> SomeEnum.KEY. */
export function inputValue(input: PreviewInput | undefined, value: unknown): unknown {
  if (!input?.enumName || typeof value !== 'string') return value;
  const enumObject = PUBLIC_API[input.enumName] as Record<string, unknown> | undefined;
  return enumObject && value in enumObject ? enumObject[value] : value;
}

export const ENTRY_COUNT = ENTRIES.length;
