import { Component, computed, signal } from '@angular/core';
import { formatNumber, formatShare } from '../../shared/format-number';

interface Row { name: string; size: number }

@Component({
  selector: 'nn-reports-page',
  template: `
    <h1>Reports</h1>
    <p>Total: {{ total() }}</p>
    <table>
      <thead><tr><th>Name</th><th>Size</th><th>Share</th></tr></thead>
      <tbody>
        @for (row of rows(); track row.name) {
          <tr><td>{{ row.name }}</td><td>{{ size(row.size) }}</td><td>{{ share(row.size) }}</td></tr>
        }
      </tbody>
    </table>
    <button type="button" (click)="addRow()">Add a row</button>
  `,
  styles: `table { border-collapse: collapse; } td, th { padding: 4px 12px; text-align: left; }`,
})
export class ReportsPage {
  protected readonly rows = signal<Row[]>([{ name: 'main', size: 120400 }, { name: 'styles', size: 4100 }]);
  private readonly sum = computed(() => this.rows().reduce((total, row) => total + row.size, 0));
  protected readonly total = computed(() => formatNumber(this.sum() / 1000, 'kB'));

  protected size(value: number): string {
    return formatNumber(value / 1000, 'kB');
  }

  protected share(value: number): string {
    return formatShare(value, this.sum());
  }

  protected addRow(): void {
    this.rows.update((rows) => [...rows, { name: `chunk ${rows.length + 1}`, size: 1000 * (rows.length + 3) }]);
  }
}
