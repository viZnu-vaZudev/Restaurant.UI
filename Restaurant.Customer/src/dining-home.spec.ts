import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DINING_AVAILABILITY } from './dining-api';
import { DiningHome } from './dining-home';

const isDiningAvailable = vi.fn<(signal: AbortSignal) => Promise<boolean>>();

describe('Dining home', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [{ provide: DINING_AVAILABILITY, useValue: isDiningAvailable }],
    });
  });

  it('loads the anonymous shell and reports connectivity', async () => {
    isDiningAvailable.mockResolvedValue(true);
    const fixture = TestBed.createComponent(DiningHome);
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('h1')?.textContent).toBe('Restaurant dining');
    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent).toBe('Connected');
  });

  it('allows a visitor to recover from an unavailable service', async () => {
    isDiningAvailable.mockRejectedValueOnce(new Error('Network unavailable'));
    isDiningAvailable.mockResolvedValueOnce(true);
    const fixture = TestBed.createComponent(DiningHome);
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent).toBe('Connection unavailable');
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    button.focus();
    button.click();
    await fixture.whenStable();

    const status = fixture.nativeElement.querySelector('[role="status"]');
    expect(status?.textContent).toBe('Connected');
    expect(button.ownerDocument.activeElement).toBe(status);
  });
});
