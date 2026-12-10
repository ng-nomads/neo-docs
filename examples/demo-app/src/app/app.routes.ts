import { Routes } from '@angular/router';
import { HomePage } from './pages/home/home-page';

/** The home page is in the initial bundle. The other pages load when the reader opens them. */
export const routes: Routes = [
  { path: '', component: HomePage, title: 'Home' },
  { path: 'reports', loadComponent: () => import('./pages/reports/reports-page').then((m) => m.ReportsPage), title: 'Reports' },
  { path: 'settings', loadComponent: () => import('./pages/settings/settings-page').then((m) => m.SettingsPage), title: 'Settings' },
  { path: 'about', loadChildren: () => import('./pages/about/about.routes').then((m) => m.aboutRoutes) },
  { path: '**', redirectTo: '' },
];
