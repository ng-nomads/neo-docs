import { Component, input } from '@angular/core';
import { IconName } from './icon-names';

/** One icon. Apps import it from @ng-nomads/ui-core/icons, not from @ng-nomads/ui-core. */
@Component({ selector: 'nn-icon', template: `<i [attr.data-icon]="name()"></i>` })
export class IconComponent {
  /** The icon to show. */
  readonly name = input.required<IconName>();
}
