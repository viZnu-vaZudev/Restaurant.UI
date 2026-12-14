export interface SaasOption {
  readonly value: string;
  readonly label: string;
}

export interface SaasField {
  readonly key: string;
  readonly label: string;
  readonly type?: 'text' | 'email' | 'password' | 'number' | 'datetime-local' | 'select';
  readonly options?: readonly SaasOption[];
  readonly initial?: string;
  readonly required?: boolean;
  readonly min?: number;
  readonly max?: number;
  readonly maxLength?: number;
  readonly minLength?: number;
  readonly help?: string;
  readonly step?: string;
}

export type SaasValues = Readonly<Record<string, string>>;

export interface SaasAction {
  readonly requiresConfirmation?: boolean;
  readonly id: string;
  readonly title: string;
  readonly submitLabel: string;
  readonly fields: readonly SaasField[];
  readonly execute: (values: SaasValues, requestId: string) => Promise<void>;
  readonly successMessage?: string;
}

export interface SaasTable {
  readonly title: string;
  readonly columns: readonly string[];
  readonly rows: readonly (readonly string[])[];
  readonly emptyMessage?: string;
}

export class SaasRequestError extends Error {
  constructor(readonly status: number, readonly detail?: string) {
    super(`SaaS request failed (${status})`);
  }
}

export class SaasFormError extends Error {}

export function failureMessage(error: unknown): string {
  if (error instanceof SaasFormError) return error.message;
  if (error instanceof SaasRequestError) {
    if (error.detail) return error.detail;
    switch (error.status) {
      case 400:
      case 422:
        return 'The service rejected these values. Check the fields and try again.';
      case 401:
        return 'Your session ended. Sign in again to continue.';
      case 403:
        return 'Your account does not have permission for this operation.';
      case 404:
        return 'The selected record is no longer available. Refresh and try again.';
      case 409:
        return 'The record changed or this operation conflicts with an existing one. Refresh and try again.';
      case 429:
        return 'Too many requests. Wait a moment before trying again.';
    }
  }

  return 'The service could not confirm the request. Try again.';
}

export function value(values: SaasValues, key: string): string {
  return values[key]?.trim() ?? '';
}

export function number(values: SaasValues, key: string): number {
  return Number(value(values, key));
}

export function rupees(minor: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(minor / 100);
}

export function dateTime(value: string | null | undefined): string {
  return value ? new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value)) : '—';
}

export const yesNo: readonly SaasOption[] = [{ value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }];
