import { AfterViewInit, ChangeDetectionStrategy, Component, ComponentRef, VERSION, ViewContainerRef, inject, signal, viewChild } from '@angular/core';

import { EXAMPLES } from '../../../generated/examples/index';
import { ShellBridge, ShellMessage } from '../bridge/shell-bridge';
import { hasVisibleOutput } from '../measure/parts/part-rects';
import { RenderStatus, ReportLoop } from '../measure/report-loop';
import { watchSize } from '../measure/size-watch';
import { ErrorCardComponent } from '../report/error-card.component';
import { Explanation } from '../report/explain-error';
import { reasonOf, RenderErrorLog } from '../report/render-error-log';

/**
 * The preview page of one example, chosen by `?example=<id>`: the generated standalone component
 * (compiled AOT in this build). It uses the same bridge as a component render: ready, rendered,
 * size and parts (measure, highlight). Inputs and content do not apply: the example is fixed code.
 */
@Component({
  selector: 'neo-preview-root',
  imports: [ErrorCardComponent],
  template: `
    @if (problem(); as card) {
      <neo-error-card [explanation]="card" [selector]="selector" />
    }
    <div class="neo-example" [hidden]="status() === 'error'"><ng-container #outlet /></div>
    <div class="neo-highlight" hidden aria-hidden="true"></div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExampleRootComponent implements AfterViewInit {
  readonly #bridge = inject(ShellBridge);
  readonly #loop = inject(ReportLoop);
  readonly #log = inject(RenderErrorLog);
  protected readonly errors = this.#log.errors;

  private readonly outlet = viewChild.required('outlet', { read: ViewContainerRef });
  readonly #id = new URLSearchParams(location.search).get('example') ?? '';
  protected readonly selector = `neo-ex-${this.#id}`;
  protected readonly status = signal<RenderStatus | 'none'>('none');
  protected readonly problem = signal<Explanation | null>(null);
  #ref: ComponentRef<unknown> | null = null;

  ngAfterViewInit(): void {
    this.#loop.start(() => (this.#ref?.location.nativeElement as Element | undefined) ?? null, (status) => this.#onStatus(status));
    this.#bridge.listen((message) => this.#onMessage(message));
    this.#render();
    this.#bridge.post({ type: 'ready', entry: this.#id, angular: VERSION.full });
    watchSize(this.#bridge);
    this.#postStatus();
  }

  /** The first status, without an animation frame (the report loop waits for one; see size-watch.ts). */
  #postStatus(): void {
    const host = this.#ref?.location.nativeElement as Element | undefined;
    const status = this.status() === 'error' ? 'error' : host && hasVisibleOutput(host) ? 'ok' : 'empty';
    document.body.dataset['status'] = status;
    this.#bridge.post({ type: 'rendered', status, errors: this.errors() });
  }

  #render(): void {
    const type = EXAMPLES[this.#id];
    if (!type) {
      this.problem.set({ tone: 'error', title: `No example "${this.#id}" in this build`, reason: 'Build the preview again after you add an example.' });
      this.status.set('error');
      return;
    }
    try {
      this.#ref = this.outlet().createComponent(type);
      this.#ref.changeDetectorRef.detectChanges();
    } catch (error) {
      this.#log.add(error);
      this.status.set('error');
      this.#showProblem();
    }
  }

  #showProblem(): void {
    const error = this.errors()[0];
    const raw = error ? `${error.code}: ${error.message}` : undefined;
    this.problem.set({ tone: 'error', title: 'This example did not render', reason: error ? reasonOf(error) : 'The preview has no details.', raw });
  }

  /** A loading example can show nothing for a moment; that is not an error. */
  #onStatus(status: RenderStatus): void {
    this.status.set(status);
    if (status === 'error') this.#showProblem();
    else this.problem.set(null);
  }

  #onMessage(message: ShellMessage): void {
    if (message.type === 'highlight') this.#loop.setHighlight(message.part);
    else if (message.type === 'measure') {
      this.#loop.setRequest({ parts: message.parts, slots: message.slots, backdrop: message.backdrop, reserved: message.reserved });
      this.#loop.resend();
    }
  }
}
