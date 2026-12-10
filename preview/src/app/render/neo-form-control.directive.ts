import { Directive, InjectionToken, OnInit, SimpleChange, forwardRef, inject } from '@angular/core';
import { FormControl, FormControlDirective, NgControl } from '@angular/forms';

/** The form control of the render. The engine provides it in the injector of the new component. */
export const NEO_FORM_CONTROL = new InjectionToken<FormControl>('NEO_FORM_CONTROL');

/**
 * `[formControl]` for a component made with createComponent.
 * - The `directives` option accepts only standalone directives, and FormControlDirective is
 *   declared in ReactiveFormsModule (NG0907). This subclass is standalone.
 * - It gets the control from DI, not from an `inputBinding`: in dev mode, one input binding on the
 *   node stops every `ComponentRef.setInput` call (NG0317), and the engine needs setInput.
 * It inherits the constructor of the parent and provides NgControl like the parent does.
 */
@Directive({
  selector: '[neoFormControl]',
  providers: [{ provide: NgControl, useExisting: forwardRef(() => NeoFormControlDirective) }],
})
export class NeoFormControlDirective extends FormControlDirective implements OnInit {
  readonly #control = inject(NEO_FORM_CONTROL);

  ngOnInit(): void {
    this.form = this.#control;
    this.ngOnChanges({ form: new SimpleChange(null, this.#control, true) });
  }
}
