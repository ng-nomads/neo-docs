import { InjectionToken, Injector, Provider, Type } from '@angular/core';

import { docsStubProviders } from '../../../generated/preview-stubs';
import { INJECTED_DATA, PARENT_HOSTS } from '../../../generated/render-helps';
import { PreviewEntry } from '../registry/preview-entry';

/**
 * What the preview tries, in this order, when a component renders an error or nothing on its own
 * (PLAN.md 5.3, "Render helps"). Each help is tried once. The shell adds input samples itself.
 *   stubs   the docs stand-ins of the config (dialog and snack bar services);
 *   data    the injected tokens with a sample from their type (for example dialog data);
 *   parent  a generated host that shows the entry inside its parent (structural directives, children).
 */
export type RenderHelp = 'stubs' | 'data' | 'parent';

/** The host that shows the entry inside its parent, or undefined. */
export function parentHostOf(entry: PreviewEntry): Type<unknown> | undefined {
  return PARENT_HOSTS[entry.id];
}

/** The next help to try for this entry, or null when none is left. */
export function nextHelp(entry: PreviewEntry, used: ReadonlySet<RenderHelp>): RenderHelp | null {
  if (!used.has('data') && INJECTED_DATA[entry.id]) return 'data';
  if (!used.has('parent') && parentHostOf(entry)) return 'parent';
  return null;
}

/** The extra services of a render: the stand-ins, then the injected samples (a later provider wins). */
export function helpInjector(entry: PreviewEntry, used: ReadonlySet<RenderHelp>, parent: Injector): Injector | undefined {
  if (!used.has('stubs') && !used.has('data')) return undefined;
  const providers: Provider[] = [...docsStubProviders];
  if (used.has('data')) {
    for (const item of INJECTED_DATA[entry.id] ?? []) providers.push({ provide: item.token as InjectionToken<unknown>, useValue: item.sample });
  }
  return Injector.create({ providers, parent });
}
