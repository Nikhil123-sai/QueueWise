/**
 * Formats a Date into YYYY-MM-DD using strictly local calendar components.
 * Never converts to UTC via toISOString().
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Adds a signed number of days to a YYYY-MM-DD string using local date components.
 */
export function addLocalDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const local = new Date(y, m - 1, d + days);
  return getLocalDateString(local);
}

/**
 * Returns true if dateStr (YYYY-MM-DD) is strictly before today's local date.
 */
export function isPastLocalDate(dateStr: string, todayStr: string = getLocalDateString()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return true;
  return dateStr < todayStr;
}

/**
 * Formats YYYY-MM-DD into a human-friendly local date label (e.g., "Sun, 6 Dec 2026").
 */
export function formatReadableDate(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const local = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return local.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Formats an ISO timestamp string into local HH:MM:SS.
 */
export function formatLocalTime(isoString?: string | null): string {
  if (!isoString) return '—';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}
