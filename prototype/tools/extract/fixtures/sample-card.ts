/* Test fixture for render samples, template samples, injected data, parents and story args. Not part of the library. */
import { APP_ID, Component, Directive, Input, TemplateRef, contentChildren, inject, input } from '@angular/core';

export enum Tone {
  Calm = 'calm',
  Loud = 'loud',
}

export interface Owner {
  name: string;
  avatarUrl?: string;
}

export interface Row {
  id: string;
  title: string;
  count: number;
  tone: Tone;
  owner: Owner;
  done?: boolean;
  open?: () => void;
}

export class SampleService {
  run(): void {}
}

@Directive({ selector: 'ng-template[fixtureRow]' })
export class FixtureRowDirective {
  readonly template = inject(TemplateRef);
}

@Component({
  selector: 'fixture-sample-card',
  template: '<div [id]="cardDetail[labelKey]">{{ cardDetail[countKey] }} {{ item.title }} {{ item?.note }}</div><ng-content />',
})
export class SampleCardComponent {
  @Input() cardDetail: any;
  @Input() labelKey: string;
  @Input() countKey: string;
  @Input() item: any;
  readonly rows = input.required<Row[]>();
  readonly service = input<SampleService>();
  readonly size = input<'small' | 'large'>('small');
  readonly rowTemplates = contentChildren(FixtureRowDirective);
  protected readonly dialogContent = inject<{ title: string }>(APP_ID);
}
