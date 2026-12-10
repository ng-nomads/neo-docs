import { Component, input, output } from '@angular/core';

export type ButtonVariant = 'filled' | 'outlined' | 'text';
export type ButtonSize = 'small' | 'medium' | 'large';

/** A push button. Use one filled button for the main action of a screen. */
@Component({
  selector: 'nn-button',
  template: `<button type="button" class="btn" [class]="variant() + ' ' + size()" [disabled]="disabled()" (click)="pressed.emit()"><ng-content /></button>`,
  styles: `
    .btn { font: 500 14px/1 system-ui, sans-serif; border: 1px solid #0f766e; border-radius: 999px; cursor: pointer; transition: background 0.15s; }
    .small { padding: 6px 12px; } .medium { padding: 10px 18px; } .large { padding: 14px 26px; font-size: 16px; }
    .filled { background: #0f766e; color: #fff; } .filled:hover { background: #115e59; }
    .outlined { background: transparent; color: #0f766e; } .outlined:hover { background: #ccfbf1; }
    .text { background: transparent; color: #0f766e; border-color: transparent; } .text:hover { background: #ccfbf1; }
    .btn:disabled { opacity: 0.45; cursor: not-allowed; }
  `,
})
export class ButtonComponent {
  /**
   * The look of the button.
   * @anatomy Pick a style
   */
  readonly variant = input<ButtonVariant>('filled');
  /**
   * The size of the button.
   * @anatomy Pick a style
   */
  readonly size = input<ButtonSize>('medium');
  /**
   * Stops clicks and dims the button.
   * @anatomy Pause the button
   */
  readonly disabled = input(false);
  /** Sent when the user presses the button. */
  readonly pressed = output<void>();
}
