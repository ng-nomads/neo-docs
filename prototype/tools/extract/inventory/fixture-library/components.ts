/* Inventory test fixture: a component, a directive, a pipe. Not part of any library. */
import { Component, Directive, Pipe, PipeTransform, contentChild, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Row, Size } from './models';
import { RowService } from './services';

@Directive({ selector: '[fxHighlight]' })
export class HighlightDirective {}

@Pipe({ name: 'shout' })
export class ShoutPipe implements PipeTransform {
  transform(value: string): string {
    return value.toUpperCase();
  }
}

/** Shows one row. */
@Component({
  selector: 'fx-row',
  imports: [HighlightDirective, ShoutPipe, CommonModule],
  hostDirectives: [HighlightDirective],
  providers: [RowService],
  template: '<button *ngIf="row()" fxHighlight>{{ row()?.title ?? "" | shout | uppercase }}</button>',
})
export class RowComponent {
  readonly row = input<Row>();
  readonly size = input<Size>(Size.Small);
  readonly picked = output<Row>();
  readonly marker = contentChild(HighlightDirective);
}

/** A list of rows: internal, and dropped by the test's config rules. */
@Component({ selector: 'fx-hidden-list', imports: [RowComponent], template: '<fx-row />' })
export class HiddenListComponent {}

/** Uses the dropped list. */
@Component({ selector: 'fx-page', imports: [HiddenListComponent, RowComponent], template: '<fx-hidden-list /><fx-row />' })
export class PageComponent {}
