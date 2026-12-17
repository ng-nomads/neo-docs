import { Component, computed, input, output } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { ButtonIcon, ICON_PATHS } from './button-icons';

export type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'elevated' | 'text';
export type ButtonSize = 'small' | 'medium' | 'large';
export type ButtonIconPosition = 'start' | 'end';

/** A Material button. Use one filled button for the main action of a screen. */
@Component({
  selector: 'nn-button',
  imports: [MatButton, MatIcon],
  template: `
    <button type="button" [matButton]="variant()" [class]="size()" [disabled]="disabled()" (click)="pressed.emit()">
      @if (iconPath() && iconPosition() === 'start') {
        <mat-icon><svg viewBox="0 0 24 24"><path [attr.d]="iconPath()" /></svg></mat-icon>
      }
      {{ label() }}<ng-content />
      @if (iconPath() && iconPosition() === 'end') {
        <mat-icon iconPositionEnd><svg viewBox="0 0 24 24"><path [attr.d]="iconPath()" /></svg></mat-icon>
      }
    </button>
  `,
  styles: `
    :host { display: inline-block; }
    button.small { height: 32px; }
    button.large { height: 56px; font-size: 16px; }
    svg { display: block; width: 100%; height: 100%; fill: currentColor; }
  `,
})
export class ButtonComponent {
  /**
   * The icon next to the text.
   * @anatomy Add an icon
   */
  readonly icon = input<ButtonIcon>('none');
  /**
   * The side of the text that the icon is on.
   * @anatomy Add an icon
   */
  readonly iconPosition = input<ButtonIconPosition>('start');
  /**
   * The text of the button. You can also put the text between the tags.
   * @anatomy Write the label
   */
  readonly label = input('');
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

  protected readonly iconPath = computed(() => ICON_PATHS[this.icon()]);
}
