import { Component, input, output, signal } from '@angular/core';
import type { Item, Override, OverrideInput, Window } from './menu-api';
import { field, priceInr } from './menu-ui';

import { MenuOfferEditor, readOffer } from './menu-offer-editor';

@Component({
  selector: 'restaurant-branch-menu-editor',
  imports: [MenuOfferEditor],
  templateUrl: './branch-editor.html',
})
export class BranchEditor {
  readonly item = input.required<Item>();
  readonly override = input<Override>();
  readonly timeZone = input.required<string>();
  readonly busy = input(false);
  readonly saved = output<OverrideInput>();
  readonly cancelled = output<void>();
  protected readonly mode = signal<string | undefined>(undefined);
  protected readonly windowRows = signal<{ key: number; window?: Window }[] | undefined>(undefined);
  protected readonly validation = signal('');
  protected readonly days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  protected readonly priceInr = priceInr;
  private nextKey = 100;

  protected scheduleMode(): string {
    const windows = this.override()?.windows;
    return this.mode() ?? (windows == null ? 'inherit' : windows.length ? 'weekly' : 'unavailable');
  }

  protected rows(): { key: number; window?: Window }[] {
    return this.windowRows() ?? this.override()?.windows?.map((window, key) => ({ key, window })) ?? [];
  }

  protected setMode(mode: string): void {
    this.mode.set(mode);
    if (mode === 'weekly' && !this.rows().length) this.addWindow();
  }

  protected addWindow(): void {
    this.windowRows.set([...this.rows(), { key: this.nextKey++ }]);
  }

  protected removeWindow(key: number): void {
    this.windowRows.set(this.rows().filter((row) => row.key !== key));
  }

  protected submit(event: SubmitEvent): void {
    event.preventDefault();
    if (this.busy()) return;
    const values = new FormData(event.currentTarget as HTMLFormElement);
    const price = field(values, 'price');
    const minutes = field(values, 'minutes');
    const soldOut = field(values, 'soldOut');
    const mode = this.scheduleMode();
    this.validation.set('');
    if (mode === 'weekly' && !this.rows().length) {
      this.validation.set('Add at least one weekly availability window.');
      return;
    }
    try {
    this.saved.emit({
      offer: readOffer(values),
      price: price ? Number(price) : null,
      preparationMinutes: minutes ? Number(minutes) : null,
      soldOut: soldOut ? soldOut === 'true' : null,
      windows: mode === 'inherit' ? null : mode === 'unavailable' ? [] : this.rows().map(({ key }) => ({
        dayOfWeek: Number(field(values, `day-${key}`)),
        start: field(values, `start-${key}`),
        end: field(values, `end-${key}`),
      })),
      version: this.override()?.version ?? 0,
    });
    } catch (error) {
      this.validation.set(error instanceof Error ? error.message : 'Check offer values.');
    }
  }
}
