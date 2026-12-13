import {
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiPlayCircle,
  FiUserCheck,
  FiXCircle,
} from 'react-icons/fi';
import { BookingStatus } from '../../types';
import { getStatusMeta } from '../../utils/status';

interface StatusBadgeProps {
  status: BookingStatus | string;
  size?: 'sm' | 'md';
}

const STATUS_ICONS: Record<string, typeof FiClock> = {
  booked: FiCalendar,
  checked_in: FiUserCheck,
  serving: FiPlayCircle,
  served: FiCheckCircle,
  cancelled: FiXCircle,
  no_show: FiClock,
};

export function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const meta = getStatusMeta(status);
  const Icon = STATUS_ICONS[status] || FiClock;
  const padding = size === 'md' ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium rounded-lg border backdrop-blur-sm shadow-xs whitespace-nowrap shrink-0 ${padding} ${meta.badgeClass}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
