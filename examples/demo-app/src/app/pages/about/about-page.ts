import { Component } from '@angular/core';
import { DatePipe } from '@angular/common';

@Component({
  selector: 'nn-about-page',
  imports: [DatePipe],
  template: `
    <h1>About</h1>
    <p>A sample app for the neo-docs bundle analyzer. Built on {{ built | date: 'longDate' }}.</p>
  `,
})
export class AboutPage {
  protected readonly built = new Date(Date.UTC(2026, 0, 1));
}
