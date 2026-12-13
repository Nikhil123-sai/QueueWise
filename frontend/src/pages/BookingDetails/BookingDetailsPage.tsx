import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  FiActivity,
  FiArrowLeft,
  FiClock,
  FiRefreshCw,
  FiUsers,
  FiXCircle,
} from 'react-icons/fi';
import { apiFetch, ApiError } from '../../api';
import { ErrorRecovery } from '../../components/ErrorRecovery/ErrorRecovery';
import { PageLoader } from '../../components/Loader/Loader';
import { ConfirmModal } from '../../components/Modal/ConfirmModal';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { LiveQueueDetails } from '../../types';
import { formatLocalTime, formatReadableDate } from '../../utils/date';
import { formatINR } from '../../utils/format';
import { getQueueStageProgress } from '../../utils/status';

export function BookingDetailsPage() {
  const { id } = useParams<{ id: string }>();

  const [details, setDetails] = useState<LiveQueueDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pollIntervalSec, setPollIntervalSec] = useState<number>(15);
  const [isHidden, setIsHidden] = useState<boolean>(
    typeof document !== 'undefined' ? document.hidden : false
  );

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const fetchQueueDetails = useCallback(
    async (silent = false) => {
      if (!id) return;
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const data = await apiFetch<LiveQueueDetails>(`/api/bookings/${id}/`);
        setDetails(data);
      } catch (err) {
        if (!silent) {
          setError(
            err instanceof ApiError ? err.detail : 'Unable to fetch live queue details.'
          );
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id]
  );

  useEffect(() => {
    fetchQueueDetails(false);
  }, [fetchQueueDetails]);

  // Track visibility state so polling pauses when tab is hidden
  useEffect(() => {
    const onVisibilityChange = () => {
      setIsHidden(document.hidden);
      if (!document.hidden) {
        fetchQueueDetails(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [fetchQueueDetails]);

  // Auto-refresh polling loop
  useEffect(() => {
    if (pollIntervalSec <= 0 || isHidden || !details) return;
    if (
      details.status === 'served' ||
      details.status === 'cancelled' ||
      details.status === 'no_show'
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      fetchQueueDetails(true);
    }, pollIntervalSec * 1000);

    return () => window.clearInterval(timer);
  }, [pollIntervalSec, isHidden, details, fetchQueueDetails]);

  const handleCancel = async () => {
    if (!details) return;
    setCancelling(true);
    try {
      await apiFetch(`/api/bookings/${details.id}/cancel/`, { method: 'POST' });
      toast.success(`Booking ${details.token_number} cancelled.`);
      setCancelOpen(false);
      await fetchQueueDetails(true);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.detail : 'Unable to cancel booking.');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return <PageLoader message="Loading your queue ticket..." />;
  }

  if (error || !details) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <ErrorRecovery
          message={error || 'Booking could not be loaded.'}
          onRetry={() => fetchQueueDetails(false)}
        />
      </div>
    );
  }

  const isTerminal =
    details.status === 'served' ||
    details.status === 'cancelled' ||
    details.status === 'no_show';
  const stageProgress = getQueueStageProgress(details.status);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <Link
          to="/bookings"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
        >
          <FiArrowLeft className="w-4 h-4" />
          <span>Back to My Bookings</span>
        </Link>

        <Link className="qw-quick" to={'/desk?ticket='+details.id}>QR, PDF & changes · {details.approval}</Link>
        {/* Live Tracking Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {!isTerminal && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl qw-glass-subpanel text-xs font-medium text-teal-800 dark:text-teal-200">
              <FiActivity className={`w-3.5 h-3.5 ${pollIntervalSec > 0 && !isHidden ? 'animate-pulse' : ''}`} />
              <span>
                {isHidden
                  ? 'Paused (tab hidden)'
                  : pollIntervalSec > 0
                    ? `Live tracking · ${pollIntervalSec}s`
                    : 'Auto-refresh paused'}
              </span>
            </div>
          )}

          <select
            aria-label="Polling refresh interval"
            value={pollIntervalSec}
            onChange={(e) => setPollIntervalSec(Number(e.target.value))}
            className="qw-glass-input px-3 py-1.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-100"
          >
            <option value={15}>Refresh every 15s</option>
            <option value={30}>Refresh every 30s</option>
            <option value={0}>Manual only</option>
          </select>

          <button
            type="button"
            onClick={() => fetchQueueDetails(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl qw-glass-btn-primary text-xs font-medium disabled:opacity-60"
          >
            <FiRefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Digital Queue Ticket */}
        <div className="lg:col-span-7 qw-glass-panel rounded-3xl overflow-hidden">
          <div className="bg-gradient-to-br from-indigo-500/15 via-white/35 to-teal-400/20 dark:from-indigo-500/20 dark:via-white/5 dark:to-sky-400/15 text-slate-900 dark:text-white p-6 sm:p-8 border-b border-slate-200/60 dark:border-white/15 transition-colors duration-300">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-300">
                  Digital Queue Ticket
                </p>
                <p className="text-sm font-semibold text-teal-700 dark:text-teal-300 mt-0.5">
                  {details.counter_name || details.department_name}
                </p>
              </div>
              <StatusBadge status={details.status} size="md" />
            </div>

            <div className="mt-6 flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-300">Your Token Number</span>
                <p className="mt-1 font-mono text-4xl sm:text-5xl font-bold tracking-tight text-indigo-700 dark:text-white tabular-nums">
                  {details.token_number}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <span className="text-xs text-slate-500 dark:text-slate-300">Now Serving</span>
                <AnimatePresence mode="wait">
                  <motion.p
                    key={details.now_serving_token || 'none'}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18 }}
                    className="mt-1 font-mono text-2xl font-bold text-orange-600 dark:text-amber-300 tabular-nums"
                  >
                    {details.now_serving_token || '—'}
                  </motion.p>
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Animated 4-Stage Queue Progress Track */}
          <div className="px-6 sm:px-8 pt-6 pb-2 border-b border-slate-200/60 dark:border-white/15">
            <div className="relative">
              <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-white/15 overflow-hidden">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: stageProgress.progressRatio }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  style={{ transformOrigin: 'left center' }}
                  className="h-full w-full rounded-full bg-gradient-to-r from-indigo-500 to-teal-400"
                />
              </div>
              <div className="mt-3 grid grid-cols-4 gap-2">
                {stageProgress.stages.map((stageLabel, idx) => {
                  const completed = !stageProgress.isHalted && idx < stageProgress.activeIndex;
                  const active = !stageProgress.isHalted && idx === stageProgress.activeIndex;
                  return (
                    <div key={stageLabel} className="flex items-center gap-1.5">
                      <span
                        className={`relative w-2.5 h-2.5 rounded-full shrink-0 ${
                          active
                            ? 'bg-indigo-600 dark:bg-sky-300'
                            : completed
                              ? 'bg-teal-500'
                              : 'bg-slate-300 dark:bg-white/25'
                        }`}
                      >
                        {active && (
                          <motion.span
                            animate={{ scale: [1, 1.9, 1], opacity: [0.7, 0, 0.7] }}
                            transition={{ repeat: Infinity, duration: 1.8 }}
                            className="absolute inset-0 rounded-full bg-indigo-500 dark:bg-sky-300"
                          />
                        )}
                      </span>
                      <span
                        className={`text-[11px] font-medium truncate ${
                          active
                            ? 'text-indigo-700 dark:text-sky-200 font-semibold'
                            : completed
                              ? 'text-teal-700 dark:text-teal-300'
                              : 'text-slate-400 dark:text-slate-400'
                        }`}
                      >
                        {stageLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Metrics Grid */}
          <div className="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-slate-200/60 dark:border-white/15">
            <div className="p-4 rounded-2xl qw-glass-subpanel">
              <span className="text-xs text-slate-500 dark:text-slate-300">Queue Position</span>
              <AnimatePresence mode="wait">
                <motion.p
                  key={String(details.queue_position)}
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.18 }}
                  className="mt-1.5 font-mono text-2xl font-bold text-indigo-600 dark:text-sky-300 tabular-nums"
                >
                  {details.queue_position === null
                    ? 'Done'
                    : details.queue_position === 0
                      ? 'Your Turn'
                      : `#${details.queue_position}`}
                </motion.p>
              </AnimatePresence>
            </div>

            <div className="p-4 rounded-2xl qw-glass-subpanel">
              <span className="text-xs text-slate-500 dark:text-slate-300 inline-flex items-center gap-1">
                <FiUsers className="w-3.5 h-3.5" /> People Ahead
              </span>
              <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {details.people_ahead}
              </p>
            </div>

            <div className="p-4 rounded-2xl qw-glass-subpanel">
              <span className="text-xs text-slate-500 dark:text-slate-300 inline-flex items-center gap-1">
                <FiClock className="w-3.5 h-3.5" /> Est. Wait Time
              </span>
              <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {details.status === 'serving'
                  ? '0 min'
                  : isTerminal
                    ? '—'
                    : `${details.estimated_wait_minutes} min`}
              </p>
            </div>
          </div>

          <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-300">
            <span className="tabular-nums">
              Last updated at <strong className="text-slate-700 dark:text-white">{formatLocalTime(details.last_updated)}</strong>
            </span>
            {details.can_cancel && (
              <button
                type="button"
                onClick={() => setCancelOpen(true)}
                className="inline-flex items-center gap-1.5 text-red-600 dark:text-red-300 font-medium hover:underline"
              >
                <FiXCircle className="w-3.5 h-3.5" />
                <span>Cancel Appointment</span>
              </button>
            )}
          </div>
        </div>

        {/* Appointment Details Card */}
        <aside className="lg:col-span-5 qw-glass-panel rounded-3xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Appointment Details
          </h2>

          <dl className="space-y-3 text-sm border-t border-slate-200/60 dark:border-white/15 pt-4">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-300">Service</dt>
              <dd className="font-semibold text-slate-900 dark:text-white text-right">
                {details.service_name}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-300">Department</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-200 text-right">
                {details.department_name}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-300">Appointment Date</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-200 text-right tabular-nums">
                {formatReadableDate(details.appointment_date)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-300">Time Slot</dt>
              <dd className="font-mono font-medium text-slate-800 dark:text-slate-200 text-right">
                {details.time_slot}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-300">Fee Charged</dt>
              <dd className="font-mono font-semibold text-slate-900 dark:text-white text-right tabular-nums">
                {formatINR(details.fee_charged)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-300">Visitor</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-200 text-right">
                {details.visitor_name}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-300">Phone</dt>
              <dd className="font-mono text-slate-800 dark:text-slate-200 text-right tabular-nums">
                {details.visitor_phone}
              </dd>
            </div>
            {details.notes && (
              <div className="pt-2 border-t border-slate-200/60 dark:border-white/15">
                <dt className="text-xs text-slate-500 dark:text-slate-300 mb-1">Notes</dt>
                <dd className="text-sm text-slate-700 dark:text-slate-200">{details.notes}</dd>
              </div>
            )}
          </dl>
        </aside>
      </div>

      <ConfirmModal
        open={cancelOpen}
        title={`Cancel booking ${details.token_number}?`}
        description="Cancelling frees your reserved slot for other citizens. This cannot be undone."
        confirmLabel="Cancel Booking"
        cancelLabel="Keep Appointment"
        loading={cancelling}
        onConfirm={handleCancel}
        onCancel={() => !cancelling && setCancelOpen(false)}
      />
    </div>
  );
}
