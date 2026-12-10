import { Component } from '@angular/core';
import { ChipComponent } from '@ng-nomads/nx-core';
/** Chips in a text box. Uses nx-chip of @ng-nomads/nx-core. */
@Component({ selector: 'nx-chip-input', imports: [ChipComponent], template: `<nx-chip label="a" />` })
export class ChipInputComponent {}
