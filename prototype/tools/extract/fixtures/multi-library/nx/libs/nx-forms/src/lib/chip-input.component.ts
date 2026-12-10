import { Component } from '@angular/core';
import { ChipComponent } from '@acme/nx-core';
/** Chips in a text box. Uses nx-chip of @acme/nx-core. */
@Component({ selector: 'nx-chip-input', imports: [ChipComponent], template: `<nx-chip label="a" />` })
export class ChipInputComponent {}
