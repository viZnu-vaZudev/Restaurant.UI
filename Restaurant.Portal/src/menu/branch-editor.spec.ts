import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { BranchEditor } from './branch-editor';
import type { Item, Override } from './menu-api';

const item: Item = {
  id: 'item', categoryId: 'category', name: 'Dosa', sortOrder: 0, archived: false, version: 1,
  price: 120, preparationMinutes: 10,
  details: {
    images: [], ingredients: [], allergens: null, dietLabels: [], variants: [],
    portions: [], addOns: [], spiceOptions: [], allowSpecialInstructions: false,
  },
};

function editor(override?: Override) {
  const fixture = TestBed.createComponent(BranchEditor);
  fixture.componentRef.setInput('item', item);
  fixture.componentRef.setInput('override', override);
  fixture.componentRef.setInput('timeZone', 'Asia/Kolkata');
  const saved = vi.fn();
  fixture.componentInstance.saved.subscribe(saved);
  fixture.detectChanges();
  const host: HTMLElement = fixture.nativeElement;
  return {
    saved,
    set(name: string, value: string) {
      const field = host.querySelector<HTMLInputElement | HTMLSelectElement>(name)!;
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
      fixture.detectChanges();
    },
    submit() {
      host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      fixture.detectChanges();
    },
  };
}

describe('Branch menu editor', () => {
  it('clears existing overrides to inherit master values', () => {
    const form = editor({
      itemId: item.id, price: 160, preparationMinutes: 15,
      soldOut: true, windows: [{ dayOfWeek: 4, start: '11:00', end: '13:00' }], version: 3,
    });
    form.set('#menu-branch-price', '');
    form.set('#menu-branch-minutes', '');
    form.set('#menu-sold-out', '');
    form.set('#menu-weekly-mode', 'inherit');
    form.submit();

    expect(form.saved).toHaveBeenCalledWith({
      offer: null, price: null, preparationMinutes: null, soldOut: null, windows: null, version: 3,
    });
  });

  it('saves zero overrides and distinguishes all-week unavailability from inheritance', () => {
    const form = editor();
    form.set('#menu-branch-price', '0');
    form.set('#menu-branch-minutes', '0');
    form.set('#menu-sold-out', 'false');
    form.set('#menu-weekly-mode', 'unavailable');
    form.submit();

    expect(form.saved).toHaveBeenCalledWith({
      offer: null, price: 0, preparationMinutes: 0, soldOut: false, windows: [], version: 0,
    });
  });
});

describe('Branch scheduled offers', () => {
  it('saves a UTC percentage offer and removes it to inherit the master offer', () => {
    const form = editor();
    form.set('#menu-offer-kind', 'percentage');
    form.set('#menu-offer-value', '25');
    form.set('#menu-offer-start', '2026-12-06T10:00');
    form.set('#menu-offer-end', '2026-12-07T10:00');
    form.submit();
    expect(form.saved).toHaveBeenLastCalledWith(expect.objectContaining({ offer: {
      kind: 'percentage', value: 25, startsAt: '2026-12-06T10:00:00.000Z', endsAt: '2026-12-07T10:00:00.000Z',
    } }));
    form.set('#menu-offer-kind', '');
    form.submit();
    expect(form.saved).toHaveBeenLastCalledWith(expect.objectContaining({ offer: null }));
  });

  it('rejects excessive percentages and reversed dates', () => {
    const form = editor();
    form.set('#menu-offer-kind', 'percentage');
    form.set('#menu-offer-value', '101');
    form.set('#menu-offer-start', '2026-12-07T10:00');
    form.set('#menu-offer-end', '2026-12-06T10:00');
    form.submit();
    expect(form.saved).not.toHaveBeenCalled();
    form.set('#menu-offer-value', '25');
    form.submit();
    expect(form.saved).not.toHaveBeenCalled();
  });
});

it('preserves offer timestamp seconds and milliseconds when saving an existing offer', () => {
  const offer = { kind: 'fixed' as const, value: 10, startsAt: '2026-12-06T10:00:12.123Z', endsAt: '2026-12-07T10:00:34.456Z' };
  const form = editor({ itemId: item.id, price: null, preparationMinutes: null, soldOut: null, windows: null, version: 2, offer });
  form.submit();
  expect(form.saved).toHaveBeenCalledWith(expect.objectContaining({ offer }));
});
