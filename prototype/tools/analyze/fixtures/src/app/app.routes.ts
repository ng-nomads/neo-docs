import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./home').then((m) => m.Home) },
  { path: 'reports', title: 'Reports', loadComponent: () => import('./reports/reports').then((m) => m.Reports) },
  {
    path: 'admin',
    children: [{ path: '', loadChildren: () => import('./admin/admin.routes').then((m) => m.adminRoutes) }],
  },
];
