import { Injectable, inject } from '@angular/core';

import { ShellBridge } from '../bridge/shell-bridge';
import { measureBoxModel } from './parts/box-model';
import { boxOf, findPart } from './parts/part-rects';

/**
 * What is under the pointer, for the shell: the part name (its note and arrow turn blue) and the
 * box model of the element (the Box model inspector, drawn by the shell over the stage).
 */
@Injectable({ providedIn: 'root' })
export class PointerReport {
  readonly #bridge = inject(ShellBridge);
  #host: () => Element | null = () => null;
  #selectors: () => Record<string, string> = () => ({});
  #rank: (name: string) => number = () => 0;
  #lastPart: string | null = null;
  #lastTarget: Element | null = null;
  #lastAlt = false;

  start(host: () => Element | null, selectors: () => Record<string, string>, rank: (name: string) => number): void {
    this.#host = host;
    this.#selectors = selectors;
    this.#rank = rank;
    document.addEventListener('mouseover', (event) => this.#reportPart(event.target as Element));
    document.addEventListener('mousemove', (event) => this.#reportBox(event.target as Element, event.altKey), { passive: true });
    document.documentElement.addEventListener('mouseleave', () => this.#clear());
    window.addEventListener('keyup', (event) => event.key === 'Alt' && this.#lastTarget && this.#reportBox(this.#lastTarget, false, true));
  }

  /** Posts the box again after a re-render (the element under a still pointer can move). */
  refresh(): void {
    if (this.#lastTarget?.isConnected) this.#reportBox(this.#lastTarget, this.#lastAlt, true);
  }

  #reportPart(target: Element | null): void {
    const host = this.#host();
    let part: string | null = null;
    if (host && target) {
      const selectors = this.#selectors();
      part = this.#innermostPart(host, target, selectors) ?? (host.contains(target) ? 'root' : null);
    }
    if (part === this.#lastPart) return;
    this.#lastPart = part;
    this.#bridge.post({ type: 'hover', part });
  }

  /** The smallest part that holds the target; on a tie, sidecar parts first. */
  #innermostPart(host: Element, target: Element, selectors: Record<string, string>): string | null {
    const hits = Object.keys(selectors)
      .filter((name) => name !== 'root')
      .map((name) => ({ name, element: findPart(host, selectors[name], name) }))
      .filter((hit): hit is { name: string; element: Element } => !!hit.element?.contains(target))
      .map(({ name, element }) => ({ name, area: (boxOf(element)?.width ?? 0) * (boxOf(element)?.height ?? 0) }));
    hits.sort((a, b) => a.area - b.area || this.#rank(a.name) - this.#rank(b.name));
    return hits[0]?.name ?? null;
  }

  #reportBox(target: Element, altKey: boolean, force = false): void {
    const host = this.#host();
    const inside = !!host && (host.contains(target) || !!target.closest('.cdk-overlay-pane'));
    const element = inside ? target : null;
    if (!force && element === this.#lastTarget && altKey === this.#lastAlt) return;
    this.#lastTarget = element;
    this.#lastAlt = altKey;
    this.#bridge.post({ type: 'inspect', box: element ? measureBoxModel(element) : null, altKey });
  }

  #clear(): void {
    this.#lastTarget = null;
    if (this.#lastPart !== null) this.#bridge.post({ type: 'hover', part: null });
    this.#lastPart = null;
    this.#bridge.post({ type: 'inspect', box: null, altKey: false });
  }
}
