import { ComponentRef, Injectable, Type, ViewContainerRef, inject, signal } from '@angular/core';
import { FormControl } from '@angular/forms';

import { ShellBridge } from './bridge/shell-bridge';
import { needsDocsStubs } from '../../generated/preview-stubs';
import { safeCopy } from './render/safe-copy';
import { applyInputs, renderEntry, withRequiredSamples } from './render/render-entry';
import { helpInjector, nextHelp, parentHostOf, RenderHelp } from './render/render-helps';
import { PreviewEntry } from './registry/preview-entry';
import { RenderErrorLog } from './report/render-error-log';

/**
 * The state of the one render in this iframe: entry, input values, content and form control.
 * It renders again only when the content changes (projectableNodes are fixed at creation).
 */
@Injectable({ providedIn: 'root' })
export class PreviewSession {
  readonly #bridge = inject(ShellBridge);
  readonly #errors = inject(RenderErrorLog);

  readonly ref = signal<ComponentRef<unknown> | null>(null);
  readonly missing = signal<string[]>([]);
  /** The parent that the stage shows the entry in (the `parent` render help), or null. */
  readonly parentShown = signal<string | null>(null);

  #outlet!: ViewContainerRef;
  #entry!: PreviewEntry;
  #type!: Type<unknown>;
  #args: Record<string, unknown> = {};
  #content = '';
  #control?: FormControl;
  readonly #helps = new Set<RenderHelp>();
  #isInputHost = false;

  /** The input values that the shell set. */
  get args(): Record<string, unknown> {
    return this.#args;
  }

  start(outlet: ViewContainerRef, entry: PreviewEntry, type: Type<unknown>): void {
    this.#outlet = outlet;
    this.#entry = entry;
    this.#type = type;
    if (entry.isFormControl && entry.kind === 'component') this.#useControl(null);
    this.render();
  }

  #useControl(value: unknown): void {
    this.#control = new FormControl(value);
    this.#control.valueChanges.subscribe((next) => this.#bridge.post({ type: 'output', name: 'form value', payload: safeCopy(next) }));
  }

  /**
   * Some failures have a known answer: a component that misses a service gets the docs stand-ins
   * of the config (preview.stubs, for example dialog services),
   * and a directive that needs a form control moves to an `<input>` with one. Each answer is tried once.
   */
  #retryAfter(error: unknown): boolean {
    const message = error instanceof Error ? error.message : String(error);
    if (!this.#helps.has('stubs') && needsDocsStubs(message)) {
      this.#helps.add('stubs');
      return true;
    }
    if (!this.#isInputHost && this.#entry.kind === 'directive' && /NgControl/.test(message)) {
      this.#isInputHost = true;
      this.#useControl('Sample text');
      return true;
    }
    return false;
  }

  /**
   * Called when the render shows an error or nothing: tries the next render help (render-helps.ts).
   * True when it rendered again.
   */
  tryNextHelp(): boolean {
    const help = this.#entry ? nextHelp(this.#entry, this.#helps) : null;
    if (!help) return false;
    this.#helps.add(help);
    this.render();
    return true;
  }

  /** Creates the component again. The count is on <body data-renders> for the live checks. */
  render(): void {
    document.body.dataset['renders'] = String(Number(document.body.dataset['renders'] ?? 0) + 1);
    this.#errors.clear();
    const { args, missing } = withRequiredSamples(this.#entry, this.#args);
    this.missing.set(missing);
    try {
      this.ref.set(this.#helps.has('parent') ? this.#renderInParent() : this.#renderAlone(args));
    } catch (error) {
      this.#outlet.clear();
      this.ref.set(null);
      if (this.#retryAfter(error)) this.render();
      else this.#errors.add(error);
    }
  }

  #renderAlone(args: Record<string, unknown>): ComponentRef<unknown> {
    return renderEntry(this.#outlet, {
      entry: this.#entry,
      type: this.#type,
      args,
      content: this.#content,
      control: this.#control,
      isInputHost: this.#isInputHost,
      injector: helpInjector(this.#entry, this.#helps, this.#outlet.injector),
      onOutput: (name, payload) => this.#bridge.post({ type: 'output', name, payload: safeCopy(payload) }),
    });
  }

  /** The generated host with the entry inside its parent. Its inputs are fixed in the host. */
  #renderInParent(): ComponentRef<unknown> {
    this.#outlet.clear();
    this.parentShown.set(this.#entry.hostParent ?? null);
    const ref = this.#outlet.createComponent(parentHostOf(this.#entry) as Type<unknown>);
    ref.changeDetectorRef.detectChanges();
    return ref;
  }

  /** New input values. A directive renders again, because its inputs are bindings. A parent host keeps its values. */
  setInputs(inputs: Record<string, unknown>, formValue?: unknown): void {
    this.#args = { ...this.#args, ...inputs };
    if (formValue !== undefined && this.#control) this.#control.setValue(formValue, { emitEvent: false });
    if (this.#helps.has('parent')) return;
    const ref = this.ref();
    if (!ref || this.#entry.kind === 'directive' || this.#errors.errors().length) {
      this.render();
      return;
    }
    try {
      applyInputs(ref, this.#entry, inputs);
      ref.changeDetectorRef.detectChanges();
    } catch (error) {
      this.#errors.add(error);
    }
  }

  setContent(html: string): void {
    if (html === this.#content) return;
    this.#content = html;
    if (!this.#helps.has('parent')) this.render();
  }
}
