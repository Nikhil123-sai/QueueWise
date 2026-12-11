import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { FiCalendar, FiPlayCircle, FiRefreshCw, FiUserX } from 'react-icons/fi';
import { apiFetch, ApiError, unwrapResults } from '../../api';
import { ErrorRecovery } from '../../components/ErrorRecovery/ErrorRecovery';
import { StaffLayout } from '../../components/Layout/StaffLayout';
import { TableSkeleton } from '../../components/Loader/Loader';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { BookingStatus, StaffQueueItem } from '../../types';
import { formatReadableDate, getLocalDateString } from '../../utils/date';
import { STAFF_ACTION_LABELS } from '../../utils/status';

export function CounterQueuePage() {
  const { user } = useAuth();
  const [selectedDate, setSelectedDate] = useState(getLocalDateString());
  const [queue, setQueue] = useState<StaffQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadQueue = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<StaffQueueItem[]>(
        `/api/counter/queue/?date=${encodeURIComponent(selectedDate)}`
      );
      const { items } = unwrapResults(res);
      setQueue(items);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to load counter live queue.');
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    loadQueue();
    const timer = window.setInterval(() => loadQueue(true), 5000);
    return () => window.clearInterval(timer);
  }, [loadQueue]);

  const handleTransition = async (row: StaffQueueItem, targetStatus: BookingStatus) => {
    if (updatingId !== null) return;
    setUpdatingId(row.id);
    try {
      const updated = await apiFetch<StaffQueueItem>(
        `/api/counter/queue/${row.id}/status/`,
        {
          method: 'POST',
          body: { status: targetStatus },
        }
      );
      setQueue((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      toast.success(`${row.token_number} updated to ${STAFF_ACTION_LABELS[targetStatus] || targetStatus}`);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.detail
          : 'Could not update queue token status.'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const currentlyServing = queue.find((item) => item.status === 'serving');

  return (
    <StaffLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header & Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
              {user?.counter_name || 'Assigned Counter'}
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
              Live Queue Control
            </h1><a className="qw-quick mt-2" href="/operations">Clock in, approve & scan →</a>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Queue schedule for {formatReadableDate(selectedDate)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <FiCalendar className="w-4 h-4 text-slate-500 dark:text-slate-300 absolute left-3 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
              <input
                type="date"
                aria-label="Queue date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="qw-glass-input pl-9 pr-3 py-2 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100"
              />
            </div>

            <button
              type="button"
              onClick={() => loadQueue()}
              disabled={loading}
              className="qw-glass-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium"
            >
              <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Queue</span>
            </button>
          </div>
        </div>

        {/* Now Serving Banner */}
        <div className="qw-glass-panel rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors duration-300">
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-xl qw-glass-subpanel text-orange-600 dark:text-amber-300">
              <FiPlayCircle className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-300">
                Currently Serving Token
              </p>
              <AnimatePresence mode="wait">
                <motion.p
                  key={currentlyServing?.token_number || 'none'}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  className="font-mono text-2xl font-bold text-indigo-700 dark:text-white tabular-nums mt-0.5"
                >
                  {currentlyServing ? currentlyServing.token_number : 'No active token'}
                </motion.p>
              </AnimatePresence>
            </div>
          </div>

          {currentlyServing && (
            <div className="flex flex-wrap items-center gap-3">
              <div className="text-left sm:text-right mr-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {currentlyServing.visitor_name}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {currentlyServing.service_name}
                </p>
              </div>
              <button
                type="button"
                disabled={updatingId === currentlyServing.id}
                onClick={() => handleTransition(currentlyServing, 'served')}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white border border-white/30 shadow-md text-xs font-semibold transition-colors disabled:opacity-60"
              >
                Mark Served
              </button>
            </div>
          )}
        </div>

        {/* Queue Table */}
        {error ? (
          <ErrorRecovery message={error} onRetry={() => loadQueue()} />
        ) : loading ? (
          <TableSkeleton rows={6} />
        ) : queue.length === 0 ? (
          <div className="qw-glass-panel rounded-3xl p-12 text-center">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              No appointments scheduled for this date
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Select another calendar date or refresh to check for new bookings.
            </p>
          </div>
        ) : (
          <div className="qw-glass-panel rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/70 dark:border-white/15 bg-white/40 dark:bg-white/5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <th className="py-3.5 px-4">Token</th>
                    <th className="py-3.5 px-4">Visitor</th>
                    <th className="py-3.5 px-4">Service</th>
                    <th className="py-3.5 px-4">Time Slot</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-sm">
                  {queue.map((row) => {
                    const isServing = row.status === 'serving';
                    const canNoShow = row.allowed_actions?.includes('no_show');
                    const isBusy = updatingId === row.id;

                    return (
                      <motion.tr
                        key={row.id}
                        layout
                        className={`transition-colors ${
                          isServing
                            ? 'bg-orange-400/15 dark:bg-amber-400/15'
                            : 'hover:bg-white/45 dark:hover:bg-white/10'
                        }`}
                      >
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            {isServing && (
                              <motion.span
                                animate={{ scale: [1, 1.25, 1] }}
                                transition={{ repeat: Infinity, duration: 1.6 }}
                                className="w-2 h-2 rounded-full bg-orange-500 shrink-0"
                                title="Currently serving"
                              />
                            )}
                            <span className="font-mono font-bold text-indigo-600 dark:text-sky-300 tabular-nums">
                              {row.token_number}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-900 dark:text-white">
                          {row.visitor_name}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 dark:text-slate-200">
                          {row.service_name}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap">
                          {row.appointment_time}
                        </td>
                        <td className="py-3.5 px-4">
                          {row.status==='booked'&&row.approval==='pending'?<a className="underline" href="/operations">Review pending</a>:<StatusBadge status={row.status} />}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {row.next_status && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleTransition(row, row.next_status!)}
                                className="qw-glass-btn-primary px-3 py-1.5 rounded-xl text-xs font-medium disabled:opacity-50"
                              >
                                {STAFF_ACTION_LABELS[row.next_status] || row.next_status}
                              </button>
                            )}
                            {canNoShow && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleTransition(row, 'no_show')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-500/15 dark:bg-red-500/20 border border-red-400/40 hover:bg-red-500/25 text-red-700 dark:text-red-200 text-xs font-medium transition-colors disabled:opacity-50"
                              >
                                <FiUserX className="w-3.5 h-3.5" />
                                <span>Mark No Show</span>
                              </button>
                            )}
                            {!row.next_status && !canNoShow && (
                              <span className="text-xs text-slate-400 dark:text-slate-400">Completed</span>
                            )}
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </StaffLayout>
  );
}
