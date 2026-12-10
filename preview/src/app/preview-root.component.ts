import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  VERSION,
  ViewContainerRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';

import { ShellBridge, ShellMessage } from './bridge/shell-bridge';
import { RenderStatus, ReportLoop } from './measure/report-loop';
import { PreviewSession } from './preview-session';
import { findEntry, typeOf } from './registry/find-entry';
import { PreviewEntry } from './registry/preview-entry';
import { ErrorCardComponent } from './report/error-card.component';
import { explainRender, Explanation } from './report/explain-error';
import { RenderErrorLog } from './report/render-error-log';

/** The preview page: one library component, chosen by `?entry=<className>`, and its error card. */
@Component({
  selector: 'neo-preview-root',
  imports: [ErrorCardComponent],
  template: `
    @if (problem(); as card) {
      <neo-error-card [explanation]="card" [selector]="selector()" [notes]="notes()" (openEntry)="openEntry($event)" />
    }
    <div class="neo-stage" [class.is-wide]="isWide()" [hidden]="status() === 'error'">
      <ng-container #outlet />
    </div>
    @if (parentShown(); as parent) {
      @if (status() === 'ok' || status() === 'warn') {
        <p class="neo-host-note">Shown inside &lt;{{ parent }}&gt;</p>
      }
    }
    <div class="neo-highlight" hidden aria-hidden="true"></div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreviewRootComponent implements AfterViewInit {
  readonly #bridge = inject(ShellBridge);
  readonly #session = inject(PreviewSession);
  readonly #loop = inject(ReportLoop);
  protected readonly errors = inject(RenderErrorLog).errors;

  private readonly outlet = viewChild.required('outlet', { read: ViewContainerRef });
  readonly #key = new URLSearchParams(location.search).get('entry');
  readonly #entry: PreviewEntry | undefined = findEntry(this.#key);
  protected readonly status = signal<RenderStatus | 'none'>('none');
  protected readonly selector = signal(this.#entry?.selector.split(',')[0].trim() ?? String(this.#key ?? 'no entry'));
  protected readonly isWide = signal(!!this.#entry?.isFormControl);

  protected readonly parentShown = this.#session.parentShown;
  protected readonly notes = computed(() => this.#session.missing().map((text) => `Required input with no sample value: ${text}`));
  /** The card: plain words and a fix (report/explain-error.ts). */
  protected readonly problem = computed((): Explanation | null => {
    const status = this.status();
    if (!this.#entry) return { tone: 'error', title: `No component "${this.#key ?? ''}" in this library`, reason: 'Use ?entry=<class name>.' };
    if (status !== 'error' && status !== 'empty' && status !== 'warn') return null;
    return explainRender({ entry: this.#entry, errors: this.errors(), status, args: this.#session.args, content: this.#content() });
  });
  readonly #content = signal('');

  ngAfterViewInit(): void {
    const host = () => (this.#session.ref()?.location.nativeElement as Element | undefined) ?? null;
    this.#loop.start(host, (status) => this.#onStatus(status));
    this.#bridge.listen((message) => this.#onMessage(message));
    if (this.#entry) this.#startRender(this.#entry);
    else this.status.set('error');
    this.#bridge.post({ type: 'ready', entry: this.#key ?? '', angular: VERSION.full });
  }

  /**
   * A block component in a centred box can collapse to zero width. Before "Nothing to show", try
   * full width. Then, for an error or nothing, the next render help (render/render-helps.ts).
   */
  #onStatus(status: RenderStatus): void {
    if (status === 'empty' && !this.isWide()) {
      this.isWide.set(true);
      this.#loop.resend();
      return;
    }
    if ((status === 'empty' || status === 'error') && this.#session.tryNextHelp()) {
      this.#loop.resend();
      return;
    }
    this.status.set(status);
  }

  /** The link on the card: the shell opens the page of that entry. */
  protected openEntry(id: string): void {
    this.#bridge.post({ type: 'open-entry', id });
  }

  #startRender(entry: PreviewEntry): void {
    const type = typeOf(entry);
    if (!type) {
      this.errors.set([{ code: 'registry', message: `${entry.className} is not exported by the library build.` }]);
      this.status.set('error');
      return;
    }
    this.#session.start(this.outlet(), entry, type);
  }

  #onMessage(message: ShellMessage): void {
    if (message.type === 'set-inputs') this.#session.setInputs(message.inputs ?? {}, message.formValue);
    else if (message.type === 'set-content') {
      this.#content.set(String(message.html ?? ''));
      this.#session.setContent(this.#content());
    }
    else if (message.type === 'highlight') this.#loop.setHighlight(message.part);
    else if (message.type === 'measure') {
      this.#loop.setRequest({ parts: message.parts, slots: message.slots, backdrop: message.backdrop, reserved: message.reserved });
      this.#loop.resend();
      return;
    }
    this.#loop.schedule();
  }
}
