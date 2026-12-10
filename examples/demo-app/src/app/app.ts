import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'nn-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <header class="bar">
      <strong>Demo app</strong>
      <nav>
        <a routerLink="/" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: true }">Home</a>
        <a routerLink="/reports" routerLinkActive="on">Reports</a>
        <a routerLink="/settings" routerLinkActive="on">Settings</a>
        <a routerLink="/about" routerLinkActive="on">About</a>
      </nav>
    </header>
    <main><router-outlet /></main>
  `,
  styles: `
    .bar { display: flex; gap: 24px; align-items: center; padding: 12px 24px; border-bottom: 1px solid #ddd; }
    nav { display: flex; gap: 16px; }
    .on { font-weight: 600; }
    main { padding: 24px; }
  `,
})
export class App {}
