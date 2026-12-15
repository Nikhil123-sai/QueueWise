import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { BeatLoader } from 'react-spinners';
import {
  FiAlertTriangle,
  FiArrowLeft,
  FiArrowRight,
  FiCalendar,
  FiCheckCircle,
  FiRefreshCw,
} from 'react-icons/fi';
import { apiFetch, ApiError, FieldErrors, unwrapResults } from '../../api';
import { ErrorRecovery } from '../../components/ErrorRecovery/ErrorRecovery';
import { PageLoader } from '../../components/Loader/Loader';
import { SlotGrid } from '../../components/SlotGrid/SlotGrid';
import { useAuth } from '../../context/AuthContext';
import { AvailabilitySlot, Booking, ServiceItem } from '../../types';
import { formatReadableDate, getLocalDateString } from '../../utils/date';
import { formatDuration, formatINR, normalizeService } from '../../utils/format';
import { validatePhone } from '../../utils/validation';

const BOOKING_STEPS = ['Select Service', 'Choose Slot', 'Enter Details', 'Confirmation'];

export function BookingPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const statePayload = (location.state as {
    service?: ServiceItem;
    date?: string;
    slot?: string;
  } | null) || {};

  const today = getLocalDateString();
  const initialDate = searchParams.get('date') || statePayload.date || today;
  const initialSlot = searchParams.get('slot') || statePayload.slot || '';

  const [service, setService] = useState<ServiceItem | null>(statePayload.service || null);
  const [loadingService, setLoadingService] = useState(!statePayload.service);
  const [serviceError, setServiceError] = useState<string | null>(null);

  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [selectedSlot, setSelectedSlot] = useState(initialSlot);
  const [choosingSlot, setChoosingSlot] = useState(!initialSlot);
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const draftKey = `qw-draft-${user?.id}-${id}`;
  const [visitorName, setVisitorName] = useState(user?.username || '');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [conflictMessage, setConflictMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  useEffect(()=>{if(user && id && !confirmedBooking) localStorage.setItem(draftKey,JSON.stringify({id,date:selectedDate,slot:selectedSlot,name:service?.name||"Appointment"}));},[user,id,confirmedBooking,draftKey,selectedDate,selectedSlot,service]);
  const loadService = useCallback(async () => {
    if (!id) return;
    setLoadingService(true);
    setServiceError(null);
    try {
      const raw = await apiFetch<Record<string, unknown>>(`/api/services/${id}/`);
      setService(normalizeService(raw, 'public'));
    } catch (err) {
      setServiceError(err instanceof ApiError ? err.detail : 'Unable to load service.');
    } finally {
      setLoadingService(false);
    }
  }, [id]);

  const loadAvailability = useCallback(
    async (dateStr: string) => {
      if (!id) return;
      setLoadingSlots(true);
      try {
        const res = await apiFetch<AvailabilitySlot[]>(
          `/api/services/${id}/availability/?date=${encodeURIComponent(dateStr)}`
        );
        const { items } = unwrapResults(res);
        setSlots(items);
      } catch {
        setSlots([]);
      } finally {
        setLoadingSlots(false);
      }
    },
    [id]
  );

  useEffect(() => {
    if (!service) {
      loadService();
    }
  }, [service, loadService]);

  useEffect(() => {
    if (choosingSlot && service) {
      loadAvailability(selectedDate);
      const timer = window.setInterval(() => loadAvailability(selectedDate), 30000);
      return () => window.clearInterval(timer);
    }
  }, [choosingSlot, service, selectedDate, loadAvailability]);

  const currentStepIndex = confirmedBooking ? 3 : choosingSlot || !selectedSlot ? 1 : 2;

  const clientErrors: Record<string, string> = {};
  if (touched.visitorName && visitorName.trim().length < 2) {
    clientErrors.visitor_name = 'Visitor name must be at least 2 characters.';
  }
  if (touched.visitorPhone && !validatePhone(visitorPhone)) {
    clientErrors.visitor_phone = 'Enter a valid 10-digit mobile number.';
  }

  const getError = (field: string) => fieldErrors[field]?.[0] || clientErrors[field];

  const handleRefreshAfterConflict = async () => {
    setConflictMessage(null);
    setSelectedSlot('');
    setChoosingSlot(true);
    await loadAvailability(selectedDate);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !service) return;

    setTouched({ visitorName: true, visitorPhone: true });
    setFieldErrors({});
    setConflictMessage(null);

    if (!selectedSlot) {
      setChoosingSlot(true);
      toast.error('Please select an available time slot.');
      return;
    }

    if (visitorName.trim().length < 2 || !validatePhone(visitorPhone)) {
      return;
    }

    setSubmitting(true);
    try {
      const booking = await apiFetch<Booking>('/api/bookings/', {
        method: 'POST',
        body: {
          service: service.id,
          appointment_date: selectedDate,
          time_slot: selectedSlot,
          visitor_name: visitorName.trim(),
          visitor_phone: visitorPhone.trim(),
          notes: notes.trim(),
        },
      });
      localStorage.removeItem(draftKey);
      setConfirmedBooking(booking);
      toast.success(`Booking received • Token ${booking.token_number}`);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409) {
          setConflictMessage(
            err.detail ||
              'The selected time slot has just become full. Please choose another available slot.'
          );
          toast.error('Selected slot is now full.');
          await loadAvailability(selectedDate);
        } else if (err.status === 400) {
          setFieldErrors(err.fieldErrors);
          toast.error(err.detail);
        } else {
          toast.error(err.detail);
        }
      } else {
        toast.error('Unable to confirm booking. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingService) {
    return <PageLoader message="Preparing booking workspace..." />;
  }

  if (serviceError || !service) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <ErrorRecovery
          message={serviceError || 'Could not load service details.'}
          onRetry={loadService}
        />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <Link
        to={`/services/${service.id}`}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 mb-6"
      >
        <FiArrowLeft className="w-4 h-4" />
        <span>Back to Service Details</span>
      </Link>

      {/* 4-Step Progress Indicator */}
      <nav aria-label="Booking progress" className="mb-8">
        <ol className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {BOOKING_STEPS.map((label, idx) => {
            const completed = idx < currentStepIndex || Boolean(confirmedBooking);
            const current = idx === currentStepIndex && !confirmedBooking;
            return (
              <li
                key={label}
                className={`p-3 rounded-2xl transition-all ${
                  current
                    ? 'qw-glass-btn-primary'
                    : completed
                      ? 'qw-glass-card text-teal-800 dark:text-teal-200 !border-teal-400/60'
                      : 'qw-glass-panel text-slate-500 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="font-mono">0{idx + 1}</span>
                  {completed && <FiCheckCircle className="w-3.5 h-3.5" />}
                </div>
                <p className="mt-1 text-xs sm:text-sm font-semibold whitespace-nowrap truncate">
                  {label}
                </p>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Confirmation Screen */}
      {confirmedBooking ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="qw-glass-panel rounded-3xl p-8 sm:p-10 text-center max-w-2xl mx-auto"
        >
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.08, type: 'spring', stiffness: 320, damping: 20 }}
            className="w-14 h-14 rounded-2xl qw-glass-subpanel text-emerald-600 dark:text-emerald-300 flex items-center justify-center mx-auto"
          >
            <FiCheckCircle className="w-7 h-7" />
          </motion.div>

          <h1 className="mt-5 font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {confirmedBooking.approval==='pending'?'Awaiting staff approval':'Appointment confirmed'}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Check approval before travelling. Show the latest QR at the counter.
            <br/><Link className="qw-quick mt-3" to={'/desk?ticket='+confirmedBooking.id}>QR, PDF & documents →</Link>
          </p>

          <div className="mt-6 py-5 px-6 rounded-2xl qw-glass-subpanel inline-block min-w-[240px]">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-300">
              Assigned Queue Token
            </span>
            <p className="mt-1 font-mono text-3xl sm:text-4xl font-bold text-indigo-600 dark:text-sky-300 tabular-nums">
              {confirmedBooking.token_number}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left qw-glass-subpanel rounded-2xl p-5 text-sm">
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-300">Service</span>
              <p className="font-semibold text-slate-900 dark:text-white">
                {confirmedBooking.service_name}
              </p>
            </div>
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-300">Department</span>
              <p className="font-semibold text-slate-900 dark:text-white">
                {confirmedBooking.department_name}
              </p>
            </div>
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-300">Date & Slot</span>
              <p className="font-semibold text-slate-900 dark:text-white tabular-nums">
                {formatReadableDate(confirmedBooking.appointment_date)} · {confirmedBooking.time_slot}
              </p>
            </div>
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-300">Fee Charged</span>
              <p className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                {formatINR(confirmedBooking.fee_charged)}
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button type="button" onClick={async()=>{try{const blob=await apiFetch<Blob>(`/api/calendar/${confirmedBooking.id}/`,{binary:true});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="queuewise.ics";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch{toast.error("Calendar download failed");}}}>Add to device calendar</button>
            <Link
              to={`/bookings/${confirmedBooking.id}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl qw-glass-btn-primary text-sm font-medium"
            >
              <span>Track Live Queue</span>
              <FiArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/bookings"
              className="px-5 py-2.5 rounded-xl qw-glass-btn-secondary text-sm font-medium"
            >
              View My Bookings
            </Link>
          </div>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Form or Slot Picker */}
          <div className="lg:col-span-7 space-y-6">
            {conflictMessage && (
              <div
                role="alert"
                className="p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 space-y-3"
              >
                <div className="flex items-start gap-3">
                  <FiAlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                      Slot No Longer Available
                    </h3>
                    <p className="mt-1 text-sm text-amber-800 dark:text-amber-300">
                      {conflictMessage}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pl-8">
                  <button
                    type="button"
                    onClick={handleRefreshAfterConflict}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium transition-colors"
                  >
                    <FiRefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh & Pick Another Slot</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/services/${service.id}`)}
                    className="px-3.5 py-2 rounded-xl border border-amber-300 dark:border-amber-700 text-xs font-medium text-amber-900 dark:text-amber-200"
                  >
                    Return to Availability Grid
                  </button>
                </div>
              </div>
            )}

            {choosingSlot ? (
              <div className="qw-glass-panel rounded-3xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                      Choose Appointment Slot
                    </h1>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                      Select an available time window for {formatReadableDate(selectedDate)}.
                    </p>
                  </div>
                  <div className="relative">
                    <FiCalendar className="w-4 h-4 text-slate-500 dark:text-slate-300 absolute left-3 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                    <input
                      type="date"
                      min={today}
                      value={selectedDate}
                      onChange={(e) => {
                        if (e.target.value) {
                          setSelectedDate(e.target.value);
                          setSearchParams({ date: e.target.value }, { replace: true });
                        }
                      }}
                      className="qw-glass-input pl-9 pr-3 py-2 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <SlotGrid
                  slots={slots}
                  selectedSlot={selectedSlot}
                  onSelectSlot={(slotTime) => {
                    setSelectedSlot(slotTime);
                    setConflictMessage(null);
                    setSearchParams({ date: selectedDate, slot: slotTime }, { replace: true });
                    setChoosingSlot(false);
                  }}
                  loading={loadingSlots}
                />
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="qw-glass-panel rounded-3xl p-6 sm:p-8 space-y-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                      Visitor Details
                    </h1>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                      Enter the applicant details for your counter token.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setChoosingSlot(true)}
                    className="px-3 py-1.5 rounded-xl qw-glass-btn-secondary text-xs font-semibold text-indigo-600 dark:text-sky-300 whitespace-nowrap"
                  >
                    Change Slot
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="booking-visitor-name"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Visitor Full Name
                  </label>
                  <input
                    id="booking-visitor-name"
                    type="text"
                    value={visitorName}
                    onChange={(e) => {
                      setVisitorName(e.target.value);
                      setFieldErrors((fe) => ({ ...fe, visitor_name: [] }));
                    }}
                    onBlur={() => setTouched((t) => ({ ...t, visitorName: true }))}
                    placeholder="Enter visitor full name"
                    className={`qw-glass-input w-full px-4 py-2.5 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 ${
                      getError('visitor_name')
                        ? '!border-red-400 focus:ring-red-500/20'
                        : 'focus:border-indigo-400 focus:ring-indigo-500/20'
                    }`}
                  />
                  {getError('visitor_name') && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {getError('visitor_name')}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="booking-visitor-phone"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Phone Number
                  </label>
                  <input
                    id="booking-visitor-phone"
                    type="tel"
                    value={visitorPhone}
                    onChange={(e) => {
                      setVisitorPhone(e.target.value);
                      setFieldErrors((fe) => ({ ...fe, visitor_phone: [] }));
                    }}
                    onBlur={() => setTouched((t) => ({ ...t, visitorPhone: true }))}
                    placeholder="10-digit mobile number"
                    className={`qw-glass-input w-full px-4 py-2.5 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 tabular-nums ${
                      getError('visitor_phone')
                        ? '!border-red-400 focus:ring-red-500/20'
                        : 'focus:border-indigo-400 focus:ring-indigo-500/20'
                    }`}
                  />
                  {getError('visitor_phone') && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {getError('visitor_phone')}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="booking-notes"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                  >
                    Additional Notes (Optional)
                  </label>
                  <textarea
                    id="booking-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Document references or accessibility notes for the counter officer..."
                    className="qw-glass-input w-full px-4 py-2.5 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20"
                  />
                  {getError('notes') && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {getError('notes')}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="qw-glass-btn-primary w-full py-3 px-4 rounded-xl font-medium text-sm flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {submitting ? (
                    <BeatLoader color="#ffffff" size={8} />
                  ) : (
                    <>
                      <span>Pay from wallet and book</span>
                      <FiArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>

          {/* Right Read-Only Booking Summary */}
          <aside className="lg:col-span-5">
            <div className="qw-glass-panel rounded-3xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Appointment Summary
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-300">
                Verified service details and official fee schedule (read-only).
              </p>

              <dl className="space-y-3 text-sm border-t border-slate-200/60 dark:border-white/15 pt-4">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-300">Service</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white text-right">
                    {service.name}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-300">Department</dt>
                  <dd className="font-medium text-slate-800 dark:text-slate-200 text-right">
                    {service.department}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-300">Duration</dt>
                  <dd className="font-medium text-slate-800 dark:text-slate-200 text-right tabular-nums">
                    {formatDuration(service.duration_minutes)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-300">Date</dt>
                  <dd className="font-medium text-slate-900 dark:text-white text-right tabular-nums">
                    {formatReadableDate(selectedDate)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-300">Time Slot</dt>
                  <dd className="font-mono font-semibold text-indigo-600 dark:text-sky-300 text-right">
                    {selectedSlot || 'Select a slot'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 pt-3 border-t border-slate-200/60 dark:border-white/15">
                  <dt className="font-semibold text-slate-700 dark:text-slate-200">
                    Authoritative Fee
                  </dt>
                  <dd className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatINR(service.fee)}
                  </dd>
                </div>
              </dl>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
