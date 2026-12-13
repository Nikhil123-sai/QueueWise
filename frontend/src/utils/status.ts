import { BookingStatus } from '../types';

export interface StatusMeta {
  value: BookingStatus;
  label: string;
  badgeClass: string;
  chartColor: string;
}

export const STATUS_CONFIG: Record<BookingStatus, StatusMeta> = {
  booked: {
    value: 'booked',
    label: 'Booked',
    badgeClass:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70',
    chartColor: '#2563EB',
  },
  checked_in: {
    value: 'checked_in',
    label: 'Checked In',
    badgeClass:
      'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800/70',
    chartColor: '#7C3AED',
  },
  serving: {
    value: 'serving',
    label: 'Serving',
    badgeClass:
      'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/70',
    chartColor: '#EA580C',
  },
  served: {
    value: 'served',
    label: 'Served',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
    chartColor: '#16A34A',
  },
  cancelled: {
    value: 'cancelled',
    label: 'Cancelled',
    badgeClass:
      'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    chartColor: '#64748B',
  },
  no_show: {
    value: 'no_show',
    label: 'No Show',
    badgeClass:
      'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/70',
    chartColor: '#DC2626',
  },
};

export const ALL_BOOKING_STATUSES: BookingStatus[] = [
  'booked',
  'checked_in',
  'serving',
  'served',
  'cancelled',
  'no_show',
];

export const STAFF_ACTION_LABELS: Record<BookingStatus, string> = {
  booked: 'Booked',
  checked_in: 'Check In',
  serving: 'Call Next',
  served: 'Mark Served',
  cancelled: 'Cancel',
  no_show: 'Mark No Show',
};

export function getStatusMeta(status: string): StatusMeta {
  if (status in STATUS_CONFIG) {
    return STATUS_CONFIG[status as BookingStatus];
  }
  return {
    value: 'booked',
    label: status,
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    chartColor: '#64748B',
  };
}

export interface QueueStageProgress {
  stages: string[];
  activeIndex: number;
  progressRatio: number;
  isHalted: boolean;
}

export function getQueueStageProgress(status: BookingStatus): QueueStageProgress {
  const stages = ['Booked', 'Checked In', 'Serving', 'Served'];
  switch (status) {
    case 'booked':
      return { stages, activeIndex: 0, progressRatio: 0.12, isHalted: false };
    case 'checked_in':
      return { stages, activeIndex: 1, progressRatio: 0.42, isHalted: false };
    case 'serving':
      return { stages, activeIndex: 2, progressRatio: 0.72, isHalted: false };
    case 'served':
      return { stages, activeIndex: 3, progressRatio: 1, isHalted: false };
    case 'cancelled':
    case 'no_show':
      return { stages, activeIndex: -1, progressRatio: 0, isHalted: true };
  }
}

