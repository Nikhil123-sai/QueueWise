import { motion } from 'framer-motion';
import { FiCheck, FiClock } from 'react-icons/fi';
import { AvailabilitySlot } from '../../types';
import { normalizeSlotStatus } from '../../utils/validation';

interface SlotGridProps {
  slots: AvailabilitySlot[];
  selectedSlot: string;
  onSelectSlot: (slotTime: string) => void;
  loading?: boolean;
  disabled?: boolean;
}

export function SlotGrid({
  slots,
  selectedSlot,
  onSelectSlot,
  loading = false,
  disabled = false,
}: SlotGridProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 animate-pulse">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-20 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
          />
        ))}
      </div>
    );
  }

  if (slots.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-6 text-center text-sm text-slate-500 dark:text-slate-400">
        No time slots returned for the selected date.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" /> Available
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" /> Limited
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-slate-400" /> Fully booked
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-indigo-600" /> Selected
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {slots.map((slot, idx) => {
          const status = normalizeSlotStatus(slot.remaining_seats, slot.capacity);
          const isFull = !!slot.expired || !slot.is_available || status === 'full';
          const isSelected = selectedSlot === slot.time_slot && !isFull;

          let cardStyles = '';
          let statusLabel = '';

          if (slot.expired) {
            cardStyles = "bg-red-100 border-red-400 text-red-700 cursor-not-allowed";
            statusLabel = "Expired";
          } else if (isSelected) {
            cardStyles =
              'qw-glass-btn-primary ring-2 ring-indigo-400/50 dark:ring-white/40';
            statusLabel = `${slot.remaining_seats} seats left`;
          } else if (isFull || disabled) {
            cardStyles =
              'qw-glass-subpanel opacity-55 text-slate-500 dark:text-slate-400 cursor-not-allowed';
            statusLabel = 'Full';
          } else if (status === 'limited') {
            cardStyles =
              'qw-glass-card bg-amber-100/45 dark:bg-amber-500/15 text-slate-900 dark:text-white border-amber-300/75 dark:border-amber-300/35';
            statusLabel = `${slot.remaining_seats} ${slot.remaining_seats === 1 ? 'seat' : 'seats'} left`;
          } else {
            cardStyles =
              'qw-glass-card bg-emerald-100/35 dark:bg-emerald-500/12 text-slate-900 dark:text-white border-emerald-300/75 dark:border-emerald-300/30';
            statusLabel = `${slot.remaining_seats} seats left`;
          }

          return (
            <motion.button
              key={slot.time_slot}
              type="button"
              disabled={isFull || disabled}
              onClick={() => onSelectSlot(slot.time_slot)}
              aria-pressed={isSelected}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, delay: idx * 0.02 }}
              whileHover={!isFull && !disabled ? { y: -2 } : undefined}
              whileTap={!isFull && !disabled ? { scale: 0.97 } : undefined}
              className={`relative p-3.5 rounded-xl border text-left transition-colors duration-150 ${cardStyles}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-sm font-semibold tabular-nums whitespace-nowrap">
                  {slot.time_slot}
                </span>
                {isSelected ? (
                  <motion.span
                    initial={{ scale: 0.4, rotate: -20 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 450, damping: 22 }}
                    className="inline-flex"
                  >
                    <FiCheck className="w-4 h-4 shrink-0" />
                  </motion.span>
                ) : (
                  <FiClock className="w-3.5 h-3.5 opacity-60 shrink-0" />
                )}
              </div>

              <div className="mt-1.5 flex items-center justify-between text-xs tabular-nums">
                <span
                  className={
                    isSelected
                      ? 'text-indigo-100 font-medium'
                      : isFull
                        ? 'text-slate-400 dark:text-slate-500 font-medium'
                        : status === 'limited'
                          ? 'text-amber-700 dark:text-amber-400 font-medium'
                          : 'text-emerald-700 dark:text-emerald-400 font-medium'
                  }
                >
                  {statusLabel}
                </span>
                <span className={isSelected ? 'text-indigo-200' : 'text-slate-400'}>
                  /{slot.capacity}
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
