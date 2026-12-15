import PendingDrafts from "../../workspace/PendingDrafts";
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { FiCalendar, FiExternalLink, FiSearch, FiXCircle } from 'react-icons/fi';
import { apiFetch, ApiError, unwrapResults } from '../../api';
import { ErrorRecovery } from '../../components/ErrorRecovery/ErrorRecovery';
import { TableSkeleton } from '../../components/Loader/Loader';
import { ConfirmModal } from '../../components/Modal/ConfirmModal';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { useDebounce } from '../../hooks/useDebounce';
import { Booking, PaginatedResponse } from '../../types';
import { formatReadableDate } from '../../utils/date';
import { formatINR } from '../../utils/format';
import { ALL_BOOKING_STATUSES, STATUS_CONFIG } from '../../utils/status';

export function MyBookingsPage() {
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const fetchBookings = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
      const res = await apiFetch<PaginatedResponse<Booking>>(
        `/api/bookings/${params.toString() ? `?${params.toString()}` : ''}`
      );
      const { items } = unwrapResults(res);
      setBookings(items);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to load your bookings.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, debouncedSearch]);

  useEffect(() => {
    fetchBookings();
    const timer = window.setInterval(() => fetchBookings(true), 5000);
    return () => window.clearInterval(timer);
  }, [fetchBookings]);

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const updated = await apiFetch<Booking>(`/api/bookings/${cancelTarget.id}/cancel/`, {
        method: 'POST',
      });
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      toast.success(`Booking ${cancelTarget.token_number} cancelled.`);
      setCancelTarget(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.detail : 'Unable to cancel booking.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track active queue tokens, review past appointments, or cancel upcoming slots.
          </p>
        </div>
        <Link
          to="/services"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl qw-glass-btn-primary text-sm font-medium whitespace-nowrap self-start sm:self-auto"
        >
          <FiCalendar className="w-4 h-4" />
          <span>Book New Appointment</span>
        </Link>
      </div>

      <PendingDrafts/>
      {/* Filters & Search */}
      <div className="qw-glass-panel rounded-3xl p-4 mb-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={!statusFilter}
              onClick={() => setStatusFilter('')}
              className={`relative px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                !statusFilter
                  ? 'text-white'
                  : 'qw-glass-btn-secondary'
              }`}
            >
              {!statusFilter && (
                <motion.span
                  layoutId="booking-status-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full qw-glass-btn-primary"
                />
              )}
              <span className="relative z-10">All</span>
            </button>
            {ALL_BOOKING_STATUSES.map((st) => {
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(st)}
                  className={`relative px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'text-white'
                      : 'qw-glass-btn-secondary'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="booking-status-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full qw-glass-btn-primary"
                    />
                  )}
                  <span className="relative z-10">{STATUS_CONFIG[st].label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <FiSearch className="w-4 h-4 text-slate-500 dark:text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
            <input
              type="search"
              aria-label="Search bookings"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search token, service, department..."
              className="qw-glass-input w-full pl-10 pr-3 py-2 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-400"
            />
          </div>
        </div>
      </div>

      {/* Content */}
      {error ? (
        <ErrorRecovery message={error} onRetry={() => fetchBookings()} />
      ) : loading ? (
        <TableSkeleton rows={5} />
      ) : bookings.length === 0 ? (
        <div className="qw-glass-panel rounded-3xl p-12 text-center">
          <div className="w-12 h-12 rounded-2xl qw-glass-subpanel text-indigo-600 dark:text-sky-300 flex items-center justify-center mx-auto mb-4">
            <FiCalendar className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            No bookings found
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            {statusFilter || debouncedSearch
              ? 'Try clearing your status filter or search query.'
              : 'You have not booked any appointments yet.'}
          </p>
          <Link
            to="/services"
            className="mt-5 inline-flex items-center px-4 py-2 rounded-xl qw-glass-btn-primary text-sm font-medium"
          >
            Browse Services
          </Link>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block qw-glass-panel rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/70 dark:border-white/15 bg-white/40 dark:bg-white/5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <th className="py-3.5 px-4">Token</th>
                    <th className="py-3.5 px-4">Service & Department</th>
                    <th className="py-3.5 px-4">Date & Slot</th>
                    <th className="py-3.5 px-4 text-right">Fee</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-sm">
                  {bookings.map((b) => (
                    <tr
                      key={b.id}
                      className="hover:bg-white/45 dark:hover:bg-white/10 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono font-semibold text-indigo-600 dark:text-sky-300 tabular-nums whitespace-nowrap">
                        {b.token_number}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {b.service_name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-300">
                          {b.department_name}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                        <p className="text-slate-800 dark:text-slate-100">
                          {formatReadableDate(b.appointment_date)}
                        </p>
                        <p className="text-xs font-mono text-slate-500 dark:text-slate-300">
                          {b.time_slot}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-medium text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                        {formatINR(b.fee_charged)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={b.status} /> <Link className="ml-2 text-xs font-semibold underline" to={"/desk?ticket="+b.id}>{b.approval} · QR & PDF</Link>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/bookings/${b.id}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl qw-glass-btn-secondary text-xs font-medium"
                          >
                            <span>View Details</span>
                            <FiExternalLink className="w-3 h-3" />
                          </Link>
                          {b.can_cancel && (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(b)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-500/15 dark:bg-red-500/20 border border-red-400/40 hover:bg-red-500/25 text-xs font-medium text-red-700 dark:text-red-200 transition-colors"
                            >
                              <FiXCircle className="w-3.5 h-3.5" />
                              <span>Cancel Booking</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {bookings.map((b, idx) => (
              <motion.div
                key={b.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.03 }}
                className="qw-glass-card rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-base text-indigo-600 dark:text-sky-300 tabular-nums">
                    {b.token_number}
                  </span>
                  <StatusBadge status={b.status} /> <Link className="ml-2 text-xs font-semibold underline" to={"/desk?ticket="+b.id}>{b.approval} · QR & PDF</Link>
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-white">
                    {b.service_name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-300 mt-0.5">
                    {b.department_name}
                  </p>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-200/60 dark:border-white/15 tabular-nums">
                  <span>
                    {formatReadableDate(b.appointment_date)} · {b.time_slot}
                  </span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">
                    {formatINR(b.fee_charged)}
                  </span>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <Link
                    to={`/bookings/${b.id}`}
                    className="flex-1 text-center py-2 px-3 rounded-xl qw-glass-btn-primary text-xs font-medium"
                  >
                    View Details
                  </Link>
                  {b.can_cancel && (
                    <button
                      type="button"
                      onClick={() => setCancelTarget(b)}
                      className="flex-1 py-2 px-3 rounded-xl bg-red-500/15 dark:bg-red-500/20 border border-red-400/40 text-red-700 dark:text-red-200 text-xs font-medium"
                    >
                      Cancel Booking
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </>
      )}

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title={`Cancel booking ${cancelTarget?.token_number || ''}?`}
        description={
          cancelTarget
            ? `Are you sure you want to cancel your appointment for ${cancelTarget.service_name} on ${formatReadableDate(cancelTarget.appointment_date)} at ${cancelTarget.time_slot}?`
            : ''
        }
        confirmLabel="Cancel Booking"
        cancelLabel="Keep Appointment"
        loading={cancelling}
        onConfirm={confirmCancel}
        onCancel={() => !cancelling && setCancelTarget(null)}
      />
    </div>
  );
}
