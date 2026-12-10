import { Routes } from '@angular/router';

export const adminRoutes: Routes = [
  { path: 'users', loadComponent: () => import('./users').then((m) => m.Users) },
];
