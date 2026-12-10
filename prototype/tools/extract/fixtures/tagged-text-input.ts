/* Test fixture for the `@anatomy` tag parser. It copies the style of the library text input. Not part of the library. */
import { Component, Input, input, model } from '@angular/core';

export type FieldAppearance = 'fill' | 'outline';
export type FloatLabel = 'auto' | 'always';
export type FieldMode = 'default' | 'compact' | 'dense' | 'roomy';
export class ErrorStateMatcher {
  isErrorState(): boolean { return false; }
}

class FieldBase {
  /**
   * Keeps the field from taking input.
   * @anatomy Pause editing
   */
  @Input() disabled = false;
}

@Component({ selector: 'fixture-text-input', template: '', inputs: ['startIcon'] })
export class TaggedTextInputComponent extends FieldBase {
  /**
   * Text shown above the field.
   * @anatomy Name the field
   */
  readonly label = input('');

  /**
   * Makes the field required.
   * @anatomy Name the field
   */
  readonly required = input.required<boolean>();

  /**
   * The text in the field.
   * @anatomy Guide the entry | order=1
   */
  readonly value = model('');

  /** Hint text. No tag: it stays out of the sections. */
  readonly placeholder = input('');

  /**
   * The look of the field.
   * @anatomy Pick a field style
   */
  readonly appearance = input<FieldAppearance>('fill');

  /**
   * Label behavior.
   * @anatomy Pick a field style
   */
  readonly floatLabel = input<FloatLabel>('auto');

  /**
   * Field density. Four options, so this is a select.
   * @anatomy Pick a field style
   */
  readonly mode = input<FieldMode>('default');

  /**
   * Rules for the error state. A class instance cannot be edited.
   * @anatomy Pick a field style
   */
  readonly errorStateMatcher = input<ErrorStateMatcher>(new ErrorStateMatcher());

  /**
   * A legacy setter input. The tag sits on the setter.
   * @anatomy Offer help | order=bad
   */
  @Input() set help(value: string) { this.helpText = value; }
  helpText = '';

  /**
   * Icon name, from the metadata list below.
   * @anatomy Add icons
   */
  startIcon = '';
}
