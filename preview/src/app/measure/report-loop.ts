import { Injectable, NgZone, inject } from '@angular/core';

import { ShellBridge } from '../bridge/shell-bridge';
import { RenderErrorLog } from '../report/render-error-log';
import { frameElement, measureBoxModel } from './parts/box-model';
import { partSelectors } from './parts/generic-parts';
import { hasVisibleOutput, measureParts, pageHeight, PartRect } from './parts/part-rects';
import { PointerReport } from './pointer-report';
import { measureSlots, SlotSpec } from './slots/slot-rects';

export type RenderStatus = 'ok' | 'warn' | 'empty' | 'error';

/** What the shell asked to measure: sidecar parts, layout slots, the backdrop element. */
export interface MeasureRequest {
  parts?: Record<string, string>;
  slots?: SlotSpec[];
  backdrop?: string;
  reserved?: string[];
}

/**
 * After every DOM change, resize or font load, measures once per frame and posts what changed:
 * the render status, the part rects, the layout slots, the box model of the component frame and
 * the page height. It also draws the outline of the part that the shell highlights.
 */
@Injectable({ providedIn: 'root' })
export class ReportLoop {
  readonly #bridge = inject(ShellBridge);
  readonly #errors = inject(RenderErrorLog);
  readonly #pointer = inject(PointerReport);
  readonly #zone = inject(NgZone);

  /** Sidecar selectors from the shell, plus the generic parts. */
  selectors: Record<string, string> = partSelectors({});
  #sidecarNames = new Set<string>();
  #request: MeasureRequest = {};
  #slotMemory = new Map<string, { width: number; height: number }>();
  #host: () => Element | null = () => null;
  #onStatus: (status: RenderStatus) => void = () => {};
  #frame = 0;
  #last = { status: '', geometry: '', height: 0 };
  #highlight: string | null = null;

  /**
   * The observers and pointer listeners run outside Angular: a mouse move or a measure must not
   * run change detection in the component (Storybook does not do that either).
   * A new status goes back into Angular, because the error card shows it.
   */
  start(host: () => Element | null, onStatus: (status: RenderStatus) => void): void {
    this.#host = host;
    this.#onStatus = (status) => this.#zone.run(() => onStatus(status));
    this.#zone.runOutsideAngular(() => this.#observe());
  }

  #observe(): void {
    const schedule = () => this.schedule();
    new MutationObserver(schedule).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    new ResizeObserver(schedule).observe(document.documentElement);
    document.fonts?.ready.then(schedule);
    document.addEventListener('transitionend', schedule, true);
    this.#pointer.start(this.#host, () => this.selectors, (name) => (this.#sidecarNames.has(name) ? 0 : 1));
    this.schedule();
  }

  schedule(): void {
    cancelAnimationFrame(this.#frame);
    this.#frame = this.#zone.runOutsideAngular(() => requestAnimationFrame(() => this.#report()));
  }

  /** Forces the next report to post everything, for a shell that asks again. */
  resend(): void {
    this.#last = { status: '', geometry: '', height: 0 };
    this.schedule();
  }

  setHighlight(part: string | null): void {
    this.#highlight = part;
    this.schedule();
  }

  /** New sidecar data. Sidecar part names rank first on hover and in slot names. */
  setRequest(request: MeasureRequest): void {
    this.#request = request;
    const fromSidecar = request.parts ?? {};
    this.#sidecarNames = new Set(Object.keys(fromSidecar));
    this.selectors = { ...fromSidecar, ...partSelectors(fromSidecar) };
  }

  statusOf(host: Element | null): RenderStatus {
    const isVisible = !!host && hasVisibleOutput(host);
    const hasErrors = this.#errors.errors().length > 0;
    if (!isVisible) return hasErrors ? 'error' : 'empty';
    return hasErrors ? 'warn' : 'ok';
  }

  #report(): void {
    const host = this.#host();
    const status = this.statusOf(host);
    if (status !== this.#last.status) {
      this.#last.status = status;
      document.body.dataset['status'] = status;
      this.#onStatus(status);
      this.#bridge.post({ type: 'rendered', status: status === 'warn' ? 'ok' : status, errors: this.#errors.errors() });
    }
    const rects = host ? measureParts(host, this.selectors) : {};
    const frame = host ? frameElement(host, this.#request.backdrop) : null;
    const box = frame ? measureBoxModel(frame) : null;
    const layout = host ? measureSlots(host, this.#request.slots ?? [], this.#request.reserved ?? [], this.selectors, this.#slotMemory) : null;
    const geometry = JSON.stringify([rects, box, layout]);
    if (geometry !== this.#last.geometry) {
      this.#last.geometry = geometry;
      this.#bridge.post({ type: 'parts', rects, box, slots: layout?.slots ?? [], axis: layout?.axis ?? 'row', isDeclared: !!layout?.isDeclared });
      this.#pointer.refresh();
    }
    const height = pageHeight();
    const isCut = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
    if (height !== this.#last.height || isCut) {
      this.#last.height = height;
      this.#bridge.post({ type: 'size', height, isCut });
    }
    this.#drawHighlight(host, rects);
  }

  #drawHighlight(host: Element | null, rects: Record<string, PartRect>): void {
    const outline = document.querySelector<HTMLElement>('.neo-highlight');
    const rect = this.#highlight && host ? rects[this.#highlight] : undefined;
    if (!outline) return;
    outline.hidden = !rect;
    if (rect) Object.assign(outline.style, { left: `${rect.x - 3}px`, top: `${rect.y - 3}px`, width: `${rect.width + 6}px`, height: `${rect.height + 6}px` });
  }
}
