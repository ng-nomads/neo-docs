import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { formatNumber } from '../../shared/format-number';

@Component({
  selector: 'nn-settings-page',
  imports: [ReactiveFormsModule],
  template: `
    <h1>Settings</h1>
    <form [formGroup]="form" (ngSubmit)="save()">
      <label>Name <input formControlName="name"></label>
      <label>Budget in kB <input type="number" formControlName="budget"></label>
      <button type="submit" [disabled]="form.invalid">Save</button>
    </form>
    <p>{{ saved }}</p>
  `,
  styles: `form { display: grid; gap: 12px; max-width: 320px; }`,
})
export class SettingsPage {
  private readonly builder = inject(FormBuilder);
  protected readonly form = this.builder.nonNullable.group({
    name: ['demo-app', Validators.required],
    budget: [500, [Validators.required, Validators.min(1)]],
  });
  protected saved = '';

  protected save(): void {
    const value = this.form.getRawValue();
    this.saved = `Saved ${value.name} with a budget of ${formatNumber(value.budget, 'kB')}.`;
  }
}
