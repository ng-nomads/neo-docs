import { AfterViewInit, ChangeDetectionStrategy, Component, VERSION, ViewContainerRef, inject, viewChildren } from '@angular/core';
import { FormControl } from '@angular/forms';

import { ShellBridge } from '../bridge/shell-bridge';
import { watchSize } from '../measure/size-watch';
import { findEntry, typeOf } from '../registry/find-entry';
import { PreviewEntry } from '../registry/preview-entry';
import { renderEntry, withRequiredSamples } from '../render/render-entry';
import { ErrorCardComponent } from '../report/error-card.component';
import { Explanation } from '../report/explain-error';
import { RenderErrorLog } from '../report/render-error-log';

interface GridCell {
  args: Record<string, unknown>;
  caption: string;
}

/** Every combination of the axis values, first axis outermost: `appearance=fill · mode=READ_ONLY`. */
export function cellsOf(entry: PreviewEntry): GridCell[] {
  const axes = entry.variants?.axes ?? [];
  let cells: GridCell[] = [{ args: { ...(entry.base ?? {}) }, caption: '' }];
  for (const axis of axes) {
    cells = cells.flatMap((cell) => axis.values.map((value) => ({
      args: { ...cell.args, [axis.input]: value },
      caption: `${cell.caption ? `${cell.caption} · ` : ''}${axis.input}=${String(value)}`,
    })));
  }
  return axes.length ? cells : [];
}

/**
 * The variant grid of one component, `?variants=<entry id>`: every cell is a real render of the
 * component, all in this one iframe. Cell values = the first sample set + the cell's axis values.
 * A form component gets its own form control per cell, with the docs form value.
 */
@Component({
  selector: 'neo-preview-root',
  imports: [ErrorCardComponent],
  template: `
    @if (!entry || !cells.length) {
      <neo-error-card [explanation]="noGrid" [selector]="key" />
    }
    <div class="neo-grid" [class.is-wide]="entry?.isFormControl">
      @for (cell of cells; track cell.caption) {
        <figure class="neo-cell">
          <div class="neo-cell-stage"><ng-container #cell /></div>
          <figcaption class="neo-cell-caption">{{ cell.caption }}</figcaption>
        </figure>
      }
    </div>
    @if (entry?.variants?.cut; as cut) {
      <p class="neo-grid-note">{{ cut.input }}: {{ cut.shown }} of {{ cut.total }} values shown (the grid has at most 24 cells).</p>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VariantGridComponent implements AfterViewInit {
  readonly #bridge = inject(ShellBridge);
  readonly #log = inject(RenderErrorLog);
  private readonly outlets = viewChildren('cell', { read: ViewContainerRef });

  protected readonly key = new URLSearchParams(location.search).get('variants') ?? '';
  protected readonly entry = findEntry(this.key);
  protected readonly cells = this.entry ? cellsOf(this.entry) : [];
  protected readonly noGrid: Explanation = { tone: 'info', title: 'No variant grid for this component', reason: 'It has no union, enum or boolean input to cross.' };

  constructor() {
    // The cells are white cards; the page around them shows the shell's canvas.
    document.documentElement.classList.add('neo-is-grid');
  }

  ngAfterViewInit(): void {
    const entry = this.entry;
    const type = entry && typeOf(entry);
    if (entry && type) this.outlets().forEach((outlet, at) => this.#renderCell(entry, type, outlet, this.cells[at]));
    document.body.dataset['status'] = this.cells.length ? 'ok' : 'empty';
    watchSize(this.#bridge);
    this.#bridge.post({ type: 'ready', entry: this.key, angular: VERSION.full });
    this.#bridge.post({ type: 'rendered', status: this.cells.length ? 'ok' : 'empty', errors: this.#log.errors() });
  }

  #renderCell(entry: PreviewEntry, type: Parameters<typeof renderEntry>[1]['type'], outlet: ViewContainerRef, cell: GridCell): void {
    const control = entry.isFormControl && entry.kind === 'component' ? new FormControl(entry.formValue ?? null) : undefined;
    try {
      renderEntry(outlet, { entry, type, args: withRequiredSamples(entry, cell.args).args, content: entry.baseContent ?? '', control, onOutput: () => undefined });
    } catch (error) {
      this.#log.add(error);
    }
  }
}
