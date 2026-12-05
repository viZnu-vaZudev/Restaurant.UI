import { SaasFormError, failureMessage } from '../../../shared/saas/saas-ui';
import { actionableError } from '../management/management-api';

export function menuError(error: unknown): string {
  return failureMessage(actionableError(error));
}

export function field(values: FormData, name: string): string {
  return String(values.get(name) ?? '').trim();
}

export function lines(value: string): string[] {
  return value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

export function requiredText(values: FormData, name: string, label: string): string {
  const text = field(values, name);
  if (!text) throw new SaasFormError(`${label} is required.`);
  return text;
}

export function priceInr(price: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(price);
}

export function menuOrder<T extends { sortOrder: number; name: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}
