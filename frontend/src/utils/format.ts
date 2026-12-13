import { ServiceItem } from '../types';

export function toNumber(value: string | number | null | undefined, fallback = 0): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === 'string') {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function formatINR(value: string | number | null | undefined): string {
  const num = toNumber(value, 0);
  if (num === 0) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

export function formatDuration(minutes: number | string | null | undefined): string {
  const mins = Math.max(0, Math.round(toNumber(minutes, 0)));
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
  }
  return `${mins} min`;
}

export function formatRating(value: string | number | null | undefined): string {
  const num = toNumber(value, 0);
  return num.toFixed(1);
}

export function normalizeDepartmentName(dept: unknown, fallback?: string): string {
  if (typeof dept === 'string' && dept.trim()) return dept;
  if (dept && typeof dept === 'object' && 'name' in dept) {
    const name = (dept as { name?: unknown }).name;
    if (typeof name === 'string' && name.trim()) return name;
  }
  return fallback || 'General Services';
}

/**
 * Adapts raw backend service objects to unified ServiceItem.
 * Reads `imageUrl` from public service endpoints and `image_url` from staff endpoints.
 */
export function normalizeService(
  raw: Record<string, unknown>,
  source: 'public' | 'staff' = 'public'
): ServiceItem {
  const feeRaw = raw.fee !== undefined && raw.fee !== null ? String(raw.fee) : '0.00';
  const imageFromSource =
    source === 'staff'
      ? (raw.image_url as string | undefined) ?? (raw.imageUrl as string | undefined)
      : (raw.imageUrl as string | undefined) ?? (raw.image_url as string | undefined);

  return {
    id: Number(raw.id),
    name: String(raw.name ?? ''),
    description: String(raw.description ?? ''),
    department: normalizeDepartmentName(
      raw.department_name ?? raw.department,
      typeof raw.department === 'string' ? raw.department : undefined
    ),
    department_id:
      typeof raw.department === 'number'
        ? raw.department
        : typeof raw.department_id === 'number'
          ? raw.department_id
          : undefined,
    category: String(raw.category ?? ''),
    fee: toNumber(feeRaw, 0),
    fee_raw: feeRaw,
    rating: toNumber(raw.rating as string | number, 4.5),
    duration_minutes: Number(raw.duration_minutes ?? raw.duration ?? 15),
    capacity_per_slot: Number(raw.capacity_per_slot ?? raw.capacity ?? 4),
    service_mode: String(raw.service_mode ?? 'In-Person'),
    is_priority: Boolean(raw.is_priority),
    image: imageFromSource || '',
    counter_name: raw.counter_name ? String(raw.counter_name) : null,
    is_active: raw.is_active !== undefined ? Boolean(raw.is_active) : true,
  };
}

export function resolveServicesReturnPath(
  fromSearch?: string | null,
  storedSearch?: string | null
): string {
  const candidate = (fromSearch || storedSearch || '').trim();
  if (!candidate) return '/services';
  const normalized = candidate.startsWith('?') ? candidate : `?${candidate}`;
  return normalized === '?' ? '/services' : `/services${normalized}`;
}

