import { ErrorHandler, Injectable, signal } from '@angular/core';

export interface RenderError {
  code: string;
  message: string;
}

/** Angular codes that the error card can explain in plain words. */
const REASONS: Record<string, string> = {
  NG0950: 'A required input has no value.',
  NG0951: 'A required query found nothing. The component needs child content.',
  NG0201: 'A service or token has no provider in the preview.',
  NG0203: 'The component calls inject() outside an injection context.',
  NG0100: 'A value changed after the check (a library bug, not a render failure).',
  NG0303: 'The preview set an input that the component does not have.',
};

export function toRenderError(error: unknown): RenderError {
  const raw = error instanceof Error ? error.message : String(error);
  const message = raw.split('\n')[0].slice(0, 400);
  const code = /NG0\d{3}/.exec(raw)?.[0] ?? (/NullInjectorError/.test(raw) ? 'NG0201' : error instanceof Error ? error.name : 'Error');
  return { code, message };
}

/** Causes found in the message text. They are more exact than the code, so they win. */
const MESSAGE_REASONS: [RegExp, string][] = [
  [/TemplateRef/, 'This directive goes on an <ng-template> inside its parent component. It has no preview of its own.'],
  [/MatCalendar/, 'This directive goes on a <mat-calendar>. It has no preview of its own.'],
  [/NgControl/, 'This needs a form control (formControl or ngModel) on the same element.'],
  [/is required but no value/, 'A required input has no value, and the preview has no sample value for its type.'],
];

export function reasonOf(error: RenderError): string {
  const found = MESSAGE_REASONS.find(([pattern]) => pattern.test(error.message));
  return found ? found[1] : (REASONS[error.code] ?? 'The component threw an error while it rendered.');
}

/**
 * The app ErrorHandler. Errors during change detection do not throw to the caller, so the preview
 * collects them here and shows them on the error card. They also go to the console.
 */
@Injectable({ providedIn: 'root' })
export class RenderErrorLog implements ErrorHandler {
  readonly errors = signal<RenderError[]>([]);

  handleError(error: unknown): void {
    console.error(error);
    this.add(error);
  }

  add(error: unknown): void {
    const next = toRenderError(error);
    if (this.errors().some((known) => known.message === next.message)) return;
    this.errors.update((list) => [...list, next].slice(-5));
  }

  clear(): void {
    this.errors.set([]);
  }
}
