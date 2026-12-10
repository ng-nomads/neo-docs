import { Injectable, NgZone, inject } from '@angular/core';

import type { BoxModelRect } from '../measure/parts/box-model';
import type { MeasureRequest } from '../measure/report-loop';
import type { SlotAxis } from '../measure/slots/slot-axis';
import type { SlotRect } from '../measure/slots/slot-rects';

/** Messages from the shell (PLAN.md 5.5, spike names). */
export type ShellMessage =
  | { type: 'set-inputs'; inputs: Record<string, unknown>; formValue?: unknown }
  | { type: 'set-content'; html: string }
  | ({ type: 'measure' } & MeasureRequest)
  | { type: 'highlight'; part: string | null };

/** Messages to the shell. */
export type PreviewMessage =
  | { type: 'ready'; entry: string; angular: string }
  | { type: 'rendered'; status: 'ok' | 'empty' | 'error'; errors: { code: string; message: string }[] }
  | { type: 'output'; name: string; payload: unknown }
  | { type: 'parts'; rects: Record<string, unknown>; box: BoxModelRect | null; slots: SlotRect[]; axis: SlotAxis; isDeclared: boolean }
  | { type: 'size'; height: number; isCut: boolean }
  | { type: 'hover'; part: string | null }
  | { type: 'inspect'; box: BoxModelRect | null; altKey: boolean }
  | { type: 'open-entry'; id: string };

const MESSAGE_TYPES = ['set-inputs', 'set-content', 'measure', 'highlight'];

/**
 * The only channel to the shell. The iframe has an opaque origin, so the preview accepts a message
 * only when it comes from the parent window, and posts with target '*'. Messages carry no secret.
 */
@Injectable({ providedIn: 'root' })
export class ShellBridge {
  readonly #zone = inject(NgZone);

  post(message: PreviewMessage): void {
    if (window.parent !== window) window.parent.postMessage(message, '*');
  }

  listen(handler: (message: ShellMessage) => void): void {
    window.addEventListener('message', (event: MessageEvent) => {
      if (event.source !== window.parent || window.parent === window) return;
      const message = event.data as ShellMessage | undefined;
      if (!message || typeof message !== 'object' || !MESSAGE_TYPES.includes(message.type)) return;
      this.#zone.run(() => handler(message));
    });
  }
}
