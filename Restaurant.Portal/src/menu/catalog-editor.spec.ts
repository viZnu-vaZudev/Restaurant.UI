import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { CatalogEditor } from './catalog-editor';

describe('Menu item editor', () => {
  it('preserves image order, option prices and explicit unknown allergens', () => {
    const fixture = TestBed.createComponent(CatalogEditor);
    fixture.componentRef.setInput('kind', 'item');
    fixture.componentRef.setInput('categories', [
      { id: 'category', parentId: null, name: 'Mains', sortOrder: 0, archived: false, version: 1 },
    ]);
    const saved = vi.fn();
    fixture.componentInstance.itemSaved.subscribe(saved);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const set = (selector: string, value: string) => {
      host.querySelector<HTMLInputElement>(selector)!.value = value;
    };

    set('#menu-name', 'Masala dosa');
    set('#menu-category-choice', 'category');
    set('#menu-price', '140.25');
    set('#menu-minutes', '12');
    set('#menu-images', 'https://example.org/hero.png\nhttps://example.org/side.png');
    [...host.querySelectorAll('button')].find((button) => button.textContent === 'Add variants option')!.click();
    fixture.detectChanges();
    set('#variants-30-name', 'Ghee');
    set('#variants-30-price', '10.50');

    host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    expect(saved).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Masala dosa',
      categoryId: 'category',
      price: 140.25,
      preparationMinutes: 12,
      version: 0,
      details: expect.objectContaining({
        images: ['https://example.org/hero.png', 'https://example.org/side.png'],
        variants: [{ name: 'Ghee', priceAdjustment: 10.5 }],
        allergens: null,
      }),
    }));
  });
});
