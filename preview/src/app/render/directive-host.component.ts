import { ChangeDetectionStrategy, Component, ElementRef, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/**
 * A plain element for a directive to sit on. The render engine adds the directive to this host
 * with the `directives` option of `createComponent`, so the directive runs on a real element.
 */
@Component({
  selector: 'neo-directive-host',
  template: '<ng-content><span class="neo-directive-text">Text in the directive host</span></ng-content>',
  styles: ':host { display: inline-block; padding: 8px 12px; border: 1px dashed #9a9aa6; border-radius: 8px; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DirectiveHostComponent {}

/**
 * An `<input>` for a directive that needs a form control (it injects NgControl), for example a
 * trim or decimal directive. The engine adds NeoFormControlDirective to it. It is its own value
 * accessor, because DefaultValueAccessor is not standalone either.
 */
@Component({
  selector: 'input[neoDirectiveInput]',
  template: '',
  host: {
    placeholder: 'Type here',
    style: 'font: inherit; padding: 8px 12px; border: 1px solid #9a9aa6; border-radius: 8px;',
    '(input)': 'onChange($any($event.target).value)',
    '(blur)': 'onTouched()',
  },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DirectiveInputHostComponent), multi: true }],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DirectiveInputHostComponent implements ControlValueAccessor {
  readonly #input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  protected onChange: (value: string) => void = () => {};
  protected onTouched: () => void = () => {};

  writeValue(value: unknown): void {
    this.#input.value = value == null ? '' : String(value);
  }

  registerOnChange(handler: (value: string) => void): void {
    this.onChange = handler;
  }

  registerOnTouched(handler: () => void): void {
    this.onTouched = handler;
  }

  setDisabledState(isDisabled: boolean): void {
    this.#input.disabled = isDisabled;
  }
}
