import { Component, input, signal } from '@angular/core';
import type { components } from '../../../shared/menu-api.generated';

type Offer = components['schemas']['MenuOffer'];

export function readOffer(values: FormData): Offer | null {
  const kind = String(values.get('offerKind') ?? '');
  if (!kind) return null;
  if (kind !== 'fixed' && kind !== 'percentage') throw new Error('Choose a valid offer type.');
  const value = Number(values.get('offerValue'));
  const start = new Date(String(values.get('offerStart') ?? '') + 'Z');
  const end = new Date(String(values.get('offerEnd') ?? '') + 'Z');
  if (!Number.isFinite(value) || value <= 0 || (kind === 'percentage' && value > 100)) {
    throw new Error('Offer must be positive; percentages cannot exceed 100.');
  }
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
    throw new Error('Choose an offer end after its start.');
  }
  return { kind: kind as Offer['kind'], value, startsAt: start.toISOString(), endsAt: end.toISOString() };
}

@Component({
  selector: 'restaurant-menu-offer-editor',
  template: `
    <fieldset class="menu-fieldset">
      <legend>Scheduled offer</legend>
      <p class="menu-hint">One offer applies at a time. An active branch offer takes precedence over an active master offer.</p>
      <div class="saas-field">
        <label for="menu-offer-kind">Offer type</label>
        <select #choice id="menu-offer-kind" name="offerKind" (change)="kind.set(choice.value)">
          <option value="" [selected]="!offer()">No offer</option>
          <option value="fixed" [selected]="offer()?.kind === 'fixed'">Fixed amount (INR)</option>
          <option value="percentage" [selected]="offer()?.kind === 'percentage'">Percentage</option>
        </select>
      </div>
      @if (kind() ?? offer()?.kind) {
        <div class="saas-fields">
          <div class="saas-field">
            <label for="menu-offer-value">Discount value</label>
            <input id="menu-offer-value" name="offerValue" type="number" required min="0.01" step="0.01"
              [max]="(kind() ?? offer()?.kind) === 'percentage' ? 100 : 999999.99" [value]="offer()?.value ?? ''">
          </div>
          <div class="saas-field">
            <label for="menu-offer-start">Offer starts (UTC)</label>
            <input id="menu-offer-start" name="offerStart" type="datetime-local" step="0.001" required [value]="utcInput(offer()?.startsAt)">
          </div>
          <div class="saas-field">
            <label for="menu-offer-end">Offer ends (UTC)</label>
            <input id="menu-offer-end" name="offerEnd" type="datetime-local" step="0.001" required [value]="utcInput(offer()?.endsAt)">
          </div>
        </div>
        <p class="menu-hint">The offer includes its start and excludes its end.</p>
      }
    </fieldset>
  `,
})
export class MenuOfferEditor {
  readonly offer = input<Offer | null>();
  protected readonly kind = signal<string | undefined>(undefined);
  protected utcInput(value?: string): string { return value ? new Date(value).toISOString().replace(/Z$/, '') : ''; }
}
