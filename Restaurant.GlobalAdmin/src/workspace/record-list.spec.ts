import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminRecordList } from './record-list';
import { saas } from '../saas/saas-api';
const response = (data: unknown) => ({ data, response: new Response(null, { status: 200 }) });
describe('Server-backed administrator lists', () => {
  beforeEach(() => { vi.restoreAllMocks(); history.replaceState(null, '', '/global-admin/?view=plans'); });
  it('requests five rows and asks the server for the next page', async () => {
    const get = vi.spyOn(saas, 'GET').mockResolvedValue(response({ items: [], total: 12, page: 1, pageSize: 5 }) as never);
    const fixture = TestBed.createComponent(AdminRecordList); fixture.componentRef.setInput('resource', 'plans'); await fixture.whenStable(); fixture.detectChanges();
    expect(get).toHaveBeenCalledWith('/api/v1/saas/admin/plans/page', expect.objectContaining({ params: { query: expect.objectContaining({ page: 1, pageSize: 5 }) } }));
    const next = [...fixture.nativeElement.querySelectorAll('button')].find((button: unknown) => (button as HTMLButtonElement).textContent === 'Next') as HTMLButtonElement;
    next.click(); await fixture.whenStable(); fixture.detectChanges();
    expect(get).toHaveBeenLastCalledWith('/api/v1/saas/admin/plans/page', expect.objectContaining({ params: { query: expect.objectContaining({ page: 2 }) } }));
    expect(new URLSearchParams(location.search).get('plansPage')).toBe('2');
  });
  it('shows a request failure without sample rows or a fabricated zero count, then retries', async () => {
    const get = vi.spyOn(saas, 'GET').mockResolvedValueOnce({ response: new Response(null, { status: 503 }) } as never).mockResolvedValue(response({ items: [], total: 0, page: 1, pageSize: 5 }) as never);
    const fixture = TestBed.createComponent(AdminRecordList); fixture.componentRef.setInput('resource', 'tenants'); await fixture.whenStable(); fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('[role="alert"]')).not.toBeNull(); expect(root.textContent).not.toContain('0 matching records'); expect(root.querySelector('tbody')).toBeNull();
    [...root.querySelectorAll('button')].find(button => button.textContent === 'Retry records')!.click(); await fixture.whenStable(); fixture.detectChanges();
    expect(get).toHaveBeenCalledTimes(2); expect(root.textContent).toContain('No records match these filters.'); expect(root.querySelector('[role="alert"]')).toBeNull();
  });
});
