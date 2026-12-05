import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ManagementRequestError } from '../management/management-api';
import { menu } from './menu-api';
import { MenuWorkspace } from './menu-workspace';

afterEach(() => vi.restoreAllMocks());

describe('Menu workspace', () => {
  it('retains a draft after a stale write and reloads saved data only on request', async () => {
    const catalog = vi.spyOn(menu, 'catalog').mockResolvedValue({
      categories: [{ id: 'category', parentId: null, name: 'Saved name', sortOrder: 0, archived: false, version: 2 }],
      items: [],
    });
    const write = vi.spyOn(menu, 'saveCategory').mockRejectedValue(new ManagementRequestError(409));
    const fixture = TestBed.createComponent(MenuWorkspace);
    fixture.componentRef.setInput('tenantId', 'restaurant');
    fixture.componentRef.setInput('isOwner', true);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(host.querySelector('[aria-label="Edit category Saved name"]')).toBeTruthy();
    });
    host.querySelector<HTMLButtonElement>('[aria-label="Edit category Saved name"]')!.click();
    fixture.detectChanges();
    const name = host.querySelector<HTMLInputElement>('#menu-name')!;
    expect(name.value).toBe('Saved name');
    name.value = 'Edited name';
    host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(host.querySelector('[role="alert"]')?.textContent).toContain('Refresh and try again');
    });

    expect(write).toHaveBeenCalledWith('restaurant', 'category', expect.objectContaining({ name: 'Edited name', version: 2 }));
    expect(name.value).toBe('Edited name');
    expect(catalog).toHaveBeenCalledTimes(1);
    [...host.querySelectorAll('button')].find((button) => button.textContent === 'Reload saved catalog')!.click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(catalog).toHaveBeenCalledTimes(2);
      expect(host.querySelector('#menu-name')).toBeNull();
    });
  });
});
