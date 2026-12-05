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
      price: null, preparationMinutes: null, soldOut: null, windows: null, version: 3,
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
      price: 0, preparationMinutes: 0, soldOut: false, windows: [], version: 0,
    });
  });
});
