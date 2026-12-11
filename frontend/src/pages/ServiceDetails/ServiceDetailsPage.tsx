import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FiArrowLeft,
  FiArrowRight,
  FiCalendar,
  FiClock,
  FiLock,
  FiStar,
  FiUsers,
} from 'react-icons/fi';
import { apiFetch, ApiError, unwrapResults } from '../../api';
import { ErrorRecovery } from '../../components/ErrorRecovery/ErrorRecovery';
import { PageLoader } from '../../components/Loader/Loader';
import { SlotGrid } from '../../components/SlotGrid/SlotGrid';
import { useAuth } from '../../context/AuthContext';
import { AvailabilitySlot, ServiceItem } from '../../types';
import { addLocalDays, formatReadableDate, getLocalDateString, isPastLocalDate } from '../../utils/date';
import { formatDuration, formatINR, formatRating, normalizeService, resolveServicesReturnPath } from '../../utils/format';

export function ServiceDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, loading: authLoading } = useAuth();

  const storedQuery =
    typeof window !== 'undefined' ? window.sessionStorage.getItem('qw_services_query') : '';
  const backToServicesPath = resolveServicesReturnPath(
    (location.state as { fromSearch?: string } | null)?.fromSearch,
    storedQuery
  );

  const today = getLocalDateString();
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [selectedSlot, setSelectedSlot] = useState<string>('');

  const [service, setService] = useState<ServiceItem | null>(null);
  const [loadingService, setLoadingService] = useState(true);
  const [notFoundError, setNotFoundError] = useState(false);
  const [serviceError, setServiceError] = useState<string | null>(null);

  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  const fetchService = useCallback(async () => {
    if (!id) return;
    setLoadingService(true);
    setNotFoundError(false);
    setServiceError(null);
    try {
      const raw = await apiFetch<Record<string, unknown>>(`/api/services/${id}/`);
      setService(normalizeService(raw, 'public'));
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setNotFoundError(true);
      } else {
        setServiceError(
          err instanceof ApiError ? err.detail : 'Unable to load service details.'
        );
      }
    } finally {
      setLoadingService(false);
    }
  }, [id]);

  const fetchAvailability = useCallback(
    async (dateStr: string) => {
      if (!id) return;
      setLoadingSlots(true);
      setSlotsError(null);
      try {
        const res = await apiFetch<AvailabilitySlot[]>(
          `/api/services/${id}/availability/?date=${encodeURIComponent(dateStr)}`
        );
        const { items } = unwrapResults(res);
        setSlots(items);
        setSelectedSlot((prev) =>
          items.some((s) => s.time_slot === prev && s.is_available && s.remaining_seats > 0)
            ? prev
            : ''
        );
      } catch (err) {
        setSlotsError(
          err instanceof ApiError ? err.detail : 'Unable to load slot availability.'
        );
        setSlots([]);
      } finally {
        setLoadingSlots(false);
      }
    },
    [id]
  );

  useEffect(() => {
    if (!authLoading) {
      fetchService();
    }
  }, [authLoading, fetchService]);

  useEffect(() => {
    if (service && !isPastLocalDate(selectedDate, today)) {
      fetchAvailability(selectedDate);
    } else if (service && isPastLocalDate(selectedDate, today)) {
      setSlots([]);
      setSelectedSlot('');
    }
  }, [service, selectedDate, today, fetchAvailability]);

  if (authLoading || loadingService) {
    return <PageLoader message="Loading service details..." />;
  }

  if (notFoundError) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <div className="qw-glass-panel rounded-3xl p-10">
          <div className="w-12 h-12 rounded-2xl qw-glass-subpanel text-indigo-600 dark:text-indigo-300 flex items-center justify-center mx-auto mb-4">
            <FiLock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Service unavailable or restricted
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            This service could not be found or requires an authenticated citizen account to access.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={backToServicesPath}
              className="px-4 py-2.5 rounded-xl qw-glass-btn-secondary text-sm font-medium"
            >
              Back to Services
            </Link>
            {!isAuthenticated && (
              <Link
                to="/login"
                className="px-4 py-2.5 rounded-xl qw-glass-btn-primary text-sm font-medium"
              >
                Login to Access Priority Services
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (serviceError || !service) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <ErrorRecovery
          message={serviceError || 'Service could not be loaded.'}
          onRetry={fetchService}
        />
      </div>
    );
  }

  const quickDates = [
    { label: 'Today', value: today },
    { label: 'Tomorrow', value: addLocalDays(today, 1) },
    { label: formatReadableDate(addLocalDays(today, 2)).split(',')[0], value: addLocalDays(today, 2) },
  ];

  const handleProceed = () => {
    if (!selectedSlot) return;
    navigate(
      `/services/${service.id}/book?date=${encodeURIComponent(selectedDate)}&slot=${encodeURIComponent(selectedSlot)}`,
      {
        state: { service, date: selectedDate, slot: selectedSlot },
      }
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <Link
        to={backToServicesPath}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 mb-6 transition-colors"
      >
        <FiArrowLeft className="w-4 h-4" />
        <span>Back to Services</span>
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Service Details & Availability Grid */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="lg:col-span-8 space-y-6"
        >
          {/* Service Info Card */}
          <div className="qw-glass-panel rounded-3xl overflow-hidden">
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-semibold text-teal-700 dark:text-teal-300">
                    {service.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{service.department}</span>
                  <span aria-hidden="true">·</span>
                  <span>{service.service_mode}</span>
                </div>
                {service.is_priority && (
                  <span className="px-2.5 py-1 rounded-lg qw-glass-btn-primary text-xs font-semibold">
                    Priority Service
                  </span>
                )}
              </div>

              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white text-balance">
                {service.name}
              </h1>
              {isAuthenticated&&<Link className="qw-quick mt-3" to={'/desk?view=services&service='+service.id}>Favourites, booking & waitlist →</Link>}

              <p className="mt-3 text-base text-slate-700 dark:text-slate-200 leading-relaxed">
                {service.description}
              </p>

              <div className="mt-6 pt-6 border-t border-slate-200/60 dark:border-white/15 grid grid-cols-2 sm:grid-cols-4 gap-4 tabular-nums">
                <div className="qw-glass-subpanel rounded-2xl p-3">
                  <span className="block text-xs text-slate-500 dark:text-slate-300">Service Fee</span>
                  <p className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white">
                    {formatINR(service.fee)}
                  </p>
                </div>
                <div className="qw-glass-subpanel rounded-2xl p-3">
                  <span className="block text-xs text-slate-500 dark:text-slate-300">Rating</span>
                  <p className="mt-1 text-base font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                    <FiStar className="w-4 h-4 text-amber-500 fill-amber-500" />
                    {formatRating(service.rating)}
                  </p>
                </div>
                <div className="qw-glass-subpanel rounded-2xl p-3">
                  <span className="block text-xs text-slate-500 dark:text-slate-300">Duration</span>
                  <p className="mt-1 text-base font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                    <FiClock className="w-4 h-4 text-indigo-500 dark:text-sky-300" />
                    {formatDuration(service.duration_minutes)}
                  </p>
                </div>
                <div className="qw-glass-subpanel rounded-2xl p-3">
                  <span className="block text-xs text-slate-500 dark:text-slate-300">Capacity</span>
                  <p className="mt-1 text-base font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                    <FiUsers className="w-4 h-4 text-teal-600 dark:text-teal-300" />
                    {service.capacity_per_slot} / slot
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Date Picker & Availability Grid */}
          <div className="qw-glass-panel rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Select Date & Time Slot
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Live slot capacity for {formatReadableDate(selectedDate)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {quickDates.map((qd) => (
                  <button
                    key={qd.value}
                    type="button"
                    onClick={() => setSelectedDate(qd.value)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium ${
                      selectedDate === qd.value
                        ? 'qw-glass-btn-primary'
                        : 'qw-glass-btn-secondary'
                    }`}
                  >
                    {qd.label}
                  </button>
                ))}
                <div className="relative">
                  <FiCalendar className="w-4 h-4 text-slate-500 dark:text-slate-300 absolute left-3 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                  <input
                    type="date"
                    aria-label="Appointment date"
                    min={today}
                    value={selectedDate}
                    onChange={(e) => {
                      if (e.target.value) setSelectedDate(e.target.value);
                    }}
                    className="qw-glass-input pl-9 pr-3 py-1.5 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-indigo-400"
                  />
                </div>
              </div>
            </div>

            {isPastLocalDate(selectedDate, today) ? (
              <div className="p-4 rounded-xl bg-amber-50/90 dark:bg-amber-950/50 border border-amber-300/70 dark:border-amber-700/50 text-sm text-amber-800 dark:text-amber-200 backdrop-blur-sm">
                Past dates cannot be booked. Please pick today or an upcoming date.
              </div>
            ) : slotsError ? (
              <ErrorRecovery
                message={slotsError}
                onRetry={() => fetchAvailability(selectedDate)}
              />
            ) : (
              <SlotGrid
                slots={slots}
                selectedSlot={selectedSlot}
                onSelectSlot={setSelectedSlot}
                loading={loadingSlots}
              />
            )}
          </div>
        </motion.div>

        {/* Right: Booking Summary */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="qw-glass-panel rounded-3xl p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Booking Summary
            </h2>

            <div className="space-y-3 text-sm border-y border-slate-200/60 dark:border-white/15 py-4">
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-300">Service</span>
                <span className="font-medium text-slate-900 dark:text-white text-right">
                  {service.name}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-300">Department</span>
                <span className="font-medium text-slate-900 dark:text-white text-right">
                  {service.department}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-300">Date</span>
                <span className="font-medium text-slate-900 dark:text-white text-right tabular-nums">
                  {formatReadableDate(selectedDate)}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-300">Selected Slot</span>
                <span className="font-mono font-semibold text-indigo-600 dark:text-sky-300 text-right">
                  {selectedSlot || 'Not selected'}
                </span>
              </div>
              <div className="flex justify-between gap-3 pt-2 border-t border-slate-200/60 dark:border-white/15">
                <span className="text-slate-700 dark:text-slate-200 font-medium">Service Fee</span>
                <span className="font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatINR(service.fee)}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={!selectedSlot}
              onClick={handleProceed}
              className={`w-full py-3 px-4 rounded-xl font-medium text-sm flex items-center justify-center gap-2 ${
                selectedSlot
                  ? 'qw-glass-btn-primary'
                  : 'qw-glass-subpanel text-slate-400 dark:text-slate-400 cursor-not-allowed'
              }`}
            >
              <span>{selectedSlot ? 'Continue to Booking' : 'Select a Time Slot First'}</span>
              {selectedSlot && <FiArrowRight className="w-4 h-4" />}
            </button>

            {!isAuthenticated && (
              <p className="text-xs text-slate-500 dark:text-slate-300 text-center">
                You will be asked to sign in before confirming your reservation.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
