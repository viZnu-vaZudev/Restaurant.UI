import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { PUBLIC_MENU } from './dining-api';
import { PublicMenu } from './public-menu';

function setup(read: ReturnType<typeof vi.fn>) {
  TestBed.configureTestingModule({ providers: [{ provide: PUBLIC_MENU, useValue: read }] });
  const fixture = TestBed.createComponent(PublicMenu);
  fixture.detectChanges();
  const host: HTMLElement = fixture.nativeElement;
  host.querySelector<HTMLInputElement>('#public-tenant')!.value = 'tenant';
  host.querySelector<HTMLInputElement>('#public-branch')!.value = 'branch';
  host.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  return { fixture, host };
}

describe('Anonymous menu browsing', () => {
  it('loads a branch without a session and renders original/discounted prices and offer details', async () => {
    const read = vi.fn().mockResolvedValue({ categories: [], items: [{
      id: 'item', categoryId: 'category', name: 'Dosa', sortOrder: 0, price: 90,
      originalPrice: 120, discountedPrice: 90, preparationMinutes: 10, status: 'available',
      offer: { kind: 'percentage', value: 25, startsAt: '2026-01-01T00:00:00Z', endsAt: '2027-01-01T00:00:00Z' },
      details: { description: 'Crisp dosa', images: [], ingredients: [], allergens: null, dietLabels: [], variants: [], portions: [], addOns: [], spiceOptions: [], allowSpecialInstructions: false },
    }] });
    const { fixture, host } = setup(read);
    await fixture.whenStable();
    expect(read).toHaveBeenCalledWith('tenant', 'branch', expect.any(AbortSignal));
    expect(host.querySelector('del')?.textContent).toContain('120.00');
    expect(host.querySelector('strong')?.textContent).toContain('90.00');
    expect(host.textContent).toContain('25% off');
    expect(host.textContent).toContain('Allergen information unknown.');
  });

  it('shows request failures and allows retrying the branch form', async () => {
    const read = vi.fn().mockRejectedValueOnce(new Error('Unavailable')).mockResolvedValueOnce({ categories: [], items: [] });
    const { fixture, host } = setup(read);
    await fixture.whenStable();
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('Menu unavailable');
    host.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    expect(host.querySelector('[role="alert"]')).toBeNull();
    expect(host.textContent).toContain('No items are currently visible');
  });
});
