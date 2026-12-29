/** Display timestamps consistently without changing the API's UTC period boundaries. */
export function dateTime(value: string | null | undefined): string {
  return value ? new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
  }).format(new Date(value)) : '—';
}
