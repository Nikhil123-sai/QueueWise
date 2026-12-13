import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FiActivity,
  FiArrowRight,
  FiCalendar,
  FiCheckCircle,
  FiChevronLeft,
  FiChevronRight,
  FiClock,
  FiFilter,
  FiHash,
  FiLock,
  FiRotateCcw,
  FiSearch,
  FiShield,
  FiX,
} from 'react-icons/fi';
import { apiFetch, ApiError, unwrapResults } from '../../api';
import { ErrorRecovery } from '../../components/ErrorRecovery/ErrorRecovery';
import { GlassTiltCard } from '../../components/GlassTiltCard/GlassTiltCard';
import { ServiceCardSkeleton } from '../../components/Loader/Loader';
import { ServiceCard } from '../../components/ServiceCard/ServiceCard';
import { useAuth } from '../../context/AuthContext';
import { useDebounce } from '../../hooks/useDebounce';
import { Department, PaginatedResponse, ServiceItem } from '../../types';
import { normalizeService } from '../../utils/format';

const CATEGORIES = [
  'Certificates',
  'Licences',
  'Property & Tax',
  'Health Services',
  'Pension Services',
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Choose a service.',
    description:
      'Browse civic certificates, licences, property tax, or health consultations with transparent fees and duration.',
    previewTitle: 'Service Directory',
    previewDetail: 'Filter by department, category, or service mode.',
    icon: FiSearch,
  },
  {
    step: '02',
    title: 'Select a date and time.',
    description:
      'Pick a convenient local calendar date and reserve one of eight real-time appointment windows.',
    previewTitle: '8 Daily Windows',
    previewDetail: '09:00 AM through 05:00 PM with live remaining seats.',
    icon: FiCalendar,
  },
  {
    step: '03',
    title: 'Receive your queue token.',
    description:
      'Confirm your visitor details and receive an official server-issued queue token immediately.',
    previewTitle: 'Token Issued',
    previewDetail: 'Verified reservation locked to your selected counter.',
    icon: FiHash,
  },
  {
    step: '04',
    title: 'Track your live queue position.',
    description:
      'Monitor the token currently being served and estimated wait time before walking up to the counter.',
    previewTitle: 'Live Ticket Updates',
    previewDetail: 'Automatic refresh keeps your queue position current.',
    icon: FiActivity,
  },
];

const PAGE_SIZE = 12;

export function ServicesPage() {
  const { isAuthenticated, isStaffMember, loading: authLoading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();

  // Filter states synchronized with URL search params
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const debouncedSearch = useDebounce(searchInput, 320);

  const category = searchParams.get('category') || '';
  const department = searchParams.get('department') || '';
  const serviceMode = searchParams.get('service_mode') || '';
  const minRating = searchParams.get('min_rating') || '';
  const ordering = searchParams.get('ordering') || 'id';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);

  const [activeHowStep, setActiveHowStep] = useState(0);
  const [departments, setDepartments] = useState<Department[]>([]);

  // Catalog state
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loadingServices, setLoadingServices] = useState(true);
  const [servicesError, setServicesError] = useState<string | null>(null);

  // Priority services state (authenticated only)
  const [priorityServices, setPriorityServices] = useState<ServiceItem[]>([]);
  const [loadingPriority, setLoadingPriority] = useState(false);

  const pendingParamsRef = useRef<URLSearchParams | null>(null);
  const prevDebouncedSearchRef = useRef<string>(debouncedSearch);

  const updateParam = useCallback(
    (updates: Record<string, string | null>, resetPage = true) => {
      const base =
        pendingParamsRef.current ||
        new URLSearchParams(
          typeof window !== 'undefined' ? window.location.search : searchParams.toString()
        );
      const next = new URLSearchParams(base);
      for (const [k, v] of Object.entries(updates)) {
        if (!v) {
          next.delete(k);
        } else {
          next.set(k, v);
        }
      }
      if (resetPage && !('page' in updates)) {
        next.delete('page');
      }
      pendingParamsRef.current = next;
      try {
        window.sessionStorage.setItem('qw_services_query', next.toString());
      } catch {
        // Ignore storage quota errors
      }
      setSearchParams(next, { replace: true });
    },
    [setSearchParams, searchParams]
  );

  // Persist active catalog query string for Back-to-Services restoration
  useEffect(() => {
    pendingParamsRef.current = new URLSearchParams(searchParams);
    try {
      window.sessionStorage.setItem('qw_services_query', searchParams.toString());
    } catch {
      // Ignore storage quota errors
    }
  }, [searchParams]);

  // Scroll cleanly to #hero or #catalog when navigating via hash
  useEffect(() => {
    if (location.hash === '#catalog') {
      const timer = window.setTimeout(() => {
        document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return () => window.clearTimeout(timer);
    }
    if (location.hash === '#hero') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [location.hash]);

  // Sync debounced search input to URL only when debouncedSearch actually changes
  useEffect(() => {
    if (prevDebouncedSearchRef.current === debouncedSearch) {
      return;
    }
    prevDebouncedSearchRef.current = debouncedSearch;
    const currentUrlSearch = searchParams.get('search') || '';
    if (debouncedSearch !== currentUrlSearch) {
      updateParam({ search: debouncedSearch || null });
    }
  }, [debouncedSearch, searchParams, updateParam]);

  // Fetch departments once
  useEffect(() => {
    let mounted = true;
    apiFetch<Department[] | PaginatedResponse<Department>>('/api/departments/')
      .then((res) => {
        if (!mounted) return;
        const { items } = unwrapResults(res);
        setDepartments(items);
      })
      .catch(() => {
        // Non-blocking
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Fetch catalog services from backend
  const fetchServices = useCallback(async () => {
    setLoadingServices(true);
    setServicesError(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('page_size', String(PAGE_SIZE));
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
      if (category) params.set('category', category);
      if (department) params.set('department', department);
      if (serviceMode) params.set('service_mode', serviceMode);
      if (minRating) params.set('min_rating', minRating);
      if (ordering && ordering !== 'id') params.set('ordering', ordering);

      const data = await apiFetch<PaginatedResponse<Record<string, unknown>>>(
        `/api/services/?${params.toString()}`
      );
      const { items, count } = unwrapResults(data);
      setServices(items.map((item) => normalizeService(item, 'public')));
      setTotalCount(count);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.detail
          : 'Could not load QueueWise services. Please retry.';
      setServicesError(msg);
    } finally {
      setLoadingServices(false);
    }
  }, [page, debouncedSearch, category, department, serviceMode, minRating, ordering]);

  useEffect(() => {
    if (!authLoading) {
      fetchServices();
    }
  }, [authLoading, fetchServices]);

  // Fetch priority services ONLY when authenticated
  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      setPriorityServices([]);
      return;
    }
    let mounted = true;
    setLoadingPriority(true);
    apiFetch<PaginatedResponse<Record<string, unknown>>>(
      '/api/services/?is_priority=true&page_size=6'
    )
      .then((data) => {
        if (!mounted) return;
        const { items } = unwrapResults(data);
        setPriorityServices(items.map((item) => normalizeService(item, 'public')));
      })
      .catch(() => {
        if (mounted) setPriorityServices([]);
      })
      .finally(() => {
        if (mounted) setLoadingPriority(false);
      });
    return () => {
      mounted = false;
    };
  }, [isAuthenticated, authLoading]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const activeFilters = useMemo(() => {
    const chips: Array<{ key: string; label: string; clear: () => void }> = [];
    if (debouncedSearch) {
      chips.push({
        key: 'search',
        label: `Search: "${debouncedSearch}"`,
        clear: () => {
          setSearchInput('');
          updateParam({ search: null });
        },
      });
    }
    if (category) {
      chips.push({
        key: 'category',
        label: `Category: ${category}`,
        clear: () => updateParam({ category: null }),
      });
    }
    if (department) {
      chips.push({
        key: 'department',
        label: `Department: ${department}`,
        clear: () => updateParam({ department: null }),
      });
    }
    if (serviceMode) {
      chips.push({
        key: 'service_mode',
        label: `Mode: ${serviceMode}`,
        clear: () => updateParam({ service_mode: null }),
      });
    }
    if (minRating) {
      chips.push({
        key: 'min_rating',
        label: `Rating: ${minRating}+`,
        clear: () => updateParam({ min_rating: null }),
      });
    }
    return chips;
  }, [debouncedSearch, category, department, serviceMode, minRating, updateParam]);

  const resetAllFilters = () => {
    pendingParamsRef.current = new URLSearchParams();
    prevDebouncedSearchRef.current = '';
    try {
      window.sessionStorage.removeItem('qw_services_query');
    } catch {
      // Ignore storage errors
    }
    setSearchInput('');
    setSearchParams({}, { replace: true });
  };

  const scrollToCatalog = () => {
    document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
  };

  const popularPreview = useMemo(() => services.slice(0, 3), [services]);

  return (
    <div className="qw-app-canvas transition-colors duration-300">
      {/* HERO SECTION */}
      <section
        id="hero"
        className="scroll-mt-20 relative overflow-hidden qw-hero-surface border-b border-indigo-100/90 dark:border-slate-800 transition-colors duration-300"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 flex flex-col justify-center"
            >
              <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
                Smart Appointment & Live Queue Management
              </p>
              <h1
                className="mt-3 font-display font-extrabold tracking-tight text-slate-900 dark:text-white text-balance"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.65rem)', lineHeight: 1.08 }}
              >
                Skip the Wait. Book Smarter.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                QueueWise connects citizens and service counters through scheduled time windows,
                transparent service fees, and real-time queue token tracking—replacing crowded
                waiting rooms with calm predictability.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={scrollToCatalog}
                  className="qw-glass-btn-primary inline-flex items-center gap-2 px-6 py-3 rounded-xl font-medium text-sm whitespace-nowrap"
                >
                  <span>Book Appointment</span>
                  <FiArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={scrollToCatalog}
                  className="qw-glass-btn-secondary inline-flex items-center gap-2 px-6 py-3 rounded-xl font-medium text-sm whitespace-nowrap"
                >
                  <span>Explore Services</span>
                </button>
              </div>

              <div className="mt-10 pt-6 border-t border-slate-300/60 dark:border-white/15 grid grid-cols-3 gap-4 max-w-lg">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    8 Daily Slots
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    09:00 AM – 05:00 PM
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Live Token
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Real-time queue order
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Clear Pricing
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Official INR service fees
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Right Hero Interactive Appointment Guide & Live Directory Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 flex items-center"
            >
              <GlassTiltCard maxTilt={3} className="w-full rounded-3xl qw-glass-panel p-6 sm:p-7">
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-teal-700 dark:text-teal-300">
                        Step {HOW_IT_WORKS_STEPS[activeHowStep].step} ·{' '}
                        {HOW_IT_WORKS_STEPS[activeHowStep].previewTitle}
                      </p>
                      <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                        {HOW_IT_WORKS_STEPS[activeHowStep].title}
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-200 mt-1">
                        {HOW_IT_WORKS_STEPS[activeHowStep].previewDetail}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveHowStep((prev) => (prev + 1) % HOW_IT_WORKS_STEPS.length)
                        }
                        className="qw-glass-btn-secondary px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap"
                      >
                        Next Step →
                      </button>
                      <Link
                        to={isAuthenticated ? '/bookings' : '/login'}
                        className="qw-glass-btn-primary px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap"
                      >
                        {isAuthenticated ? 'My Bookings' : 'Sign In'}
                      </Link>
                    </div>
                  </div>

                  {/* Interactive step progress bar */}
                  <div className="h-2 rounded-full qw-glass-subpanel overflow-hidden">
                    <motion.div
                      animate={{
                        width: `${((activeHowStep + 1) / HOW_IT_WORKS_STEPS.length) * 100}%`,
                      }}
                      transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-teal-400"
                    />
                  </div>

                  {/* Clickable 4-step interactive selector */}
                  <div className="grid grid-cols-4 gap-2">
                    {HOW_IT_WORKS_STEPS.map((item, idx) => {
                      const isActive = idx === activeHowStep;
                      return (
                        <button
                          key={item.step}
                          type="button"
                          onClick={() => setActiveHowStep(idx)}
                          className={`px-2.5 py-2.5 rounded-xl text-left transition-all ${
                            isActive
                              ? 'qw-glass-btn-primary'
                              : 'qw-glass-subpanel hover:border-indigo-400/60 dark:hover:border-white/50'
                          }`}
                        >
                          <span
                            className={`block font-mono text-xs font-bold tabular-nums ${
                              isActive ? 'text-white' : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {item.step}
                          </span>
                          <span
                            className={`block text-[11px] font-medium mt-0.5 truncate ${
                              isActive
                                ? 'text-indigo-100'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {item.previewTitle}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-200/70 dark:border-white/15 text-xs">
                    <div className="p-3 rounded-xl qw-glass-subpanel">
                      <span className="text-slate-600 dark:text-slate-300 block">
                        Civic Departments
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block tabular-nums">
                        {departments.length} Configured
                      </span>
                    </div>
                    <div className="p-3 rounded-xl qw-glass-subpanel">
                      <span className="text-slate-600 dark:text-slate-300 block">
                        Live Service Directory
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block tabular-nums">
                        {loadingServices
                          ? 'Loading...'
                          : `${totalCount} ${totalCount === 1 ? 'Service' : 'Services'}`}
                      </span>
                    </div>
                  </div>
                </div>
              </GlassTiltCard>
            </motion.div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS (4 INTERACTIVE STEPS) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-b border-slate-300/50 dark:border-white/15">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
              How QueueWise Works
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-slate-600 dark:text-slate-400">
              Four straightforward steps from service discovery to counter completion.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {HOW_IT_WORKS_STEPS.map((item, idx) => {
            const Icon = item.icon;
            const isActive = activeHowStep === idx;
            return (
              <motion.button
                key={item.step}
                type="button"
                onClick={() => setActiveHowStep(idx)}
                whileHover={{ y: -4 }}
                transition={{ duration: 0.16 }}
                className={`text-left p-5 rounded-2xl qw-glass-card ${
                  isActive
                    ? 'ring-2 ring-indigo-500/40 dark:ring-white/45 -translate-y-1'
                    : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-indigo-700 dark:text-sky-300">
                    {item.step}
                  </span>
                  <span
                    className={`p-2 rounded-xl transition-colors ${
                      isActive
                        ? 'qw-glass-btn-primary'
                        : 'qw-glass-subpanel text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                </div>
                <h3 className="mt-4 font-display text-base font-semibold text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {item.description}
                </p>
              </motion.button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeHowStep}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="mt-4 p-4 sm:p-5 rounded-2xl qw-glass-panel flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-lg qw-glass-btn-primary">
                Step {HOW_IT_WORKS_STEPS[activeHowStep].step}
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {HOW_IT_WORKS_STEPS[activeHowStep].previewTitle}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {HOW_IT_WORKS_STEPS[activeHowStep].previewDetail}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={scrollToCatalog}
              className="text-xs font-semibold text-indigo-700 dark:text-sky-300 hover:underline whitespace-nowrap self-start sm:self-center"
            >
              Browse services below →
            </button>
          </motion.div>
        </AnimatePresence>
      </section>

      {/* PRIORITY SERVICES SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold text-teal-700 dark:text-teal-300">
              Dedicated Express Desks
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
              Priority Services
            </h2>
          </div>
          {isAuthenticated && (
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
              Showing {priorityServices.length} priority services
            </span>
          )}
        </div>

        {!isAuthenticated ? (
          <div className="relative overflow-hidden rounded-3xl qw-glass-panel p-8 sm:p-10 transition-colors duration-300">
            <div className="max-w-2xl relative z-10">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-300 mb-3">
                <FiLock className="w-4 h-4" />
                <span>Authenticated Citizen Access Required</span>
              </div>
              <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white text-balance">
                Unlock Priority & Express Counter Services
              </h3>
              <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-200 leading-relaxed">
                Priority same-day clearance desks are reserved for signed-in citizens. Sign in with
                your account to view availability and reserve express slots.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to="/login"
                  className="qw-glass-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium"
                >
                  <span>Login to Unlock Priority Services</span>
                  <FiArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/register"
                  className="qw-glass-btn-secondary inline-flex items-center px-5 py-2.5 rounded-xl text-sm font-medium"
                >
                  Register Account
                </Link>
              </div>
            </div>
          </div>
        ) : loadingPriority ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, idx) => (
              <ServiceCardSkeleton key={idx} />
            ))}
          </div>
        ) : priorityServices.length === 0 ? (
          <div className="qw-glass-panel rounded-3xl p-8 text-center">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              No priority services published yet
            </h3>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
              Express counter offerings added by department staff will appear here once published.
            </p>
            {isStaffMember && (
              <Link
                to="/counter/services/new"
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl qw-glass-btn-primary text-xs font-semibold"
              >
                <span>Publish Priority Service</span>
                <FiArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {priorityServices.map((svc, idx) => (
              <ServiceCard key={svc.id} service={svc} index={idx} />
            ))}
          </div>
        )}
      </section>

      {/* SERVICE DISCOVERY CATALOG */}
      <section
        id="catalog"
        className="scroll-mt-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-slate-200 dark:border-slate-800"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
              All Services
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
              {loadingServices
                ? 'Loading service catalog...'
                : `${totalCount} ${totalCount === 1 ? 'service' : 'services'} available`}
            </p>
          </div>
        </div>

        {/* Category Segmented Tabs with Gliding 3D Glass Pill */}
        <div
          className="flex items-center gap-2 overflow-x-auto pb-2 mb-5"
          role="tablist"
          aria-label="Service categories"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!category}
            onClick={() => updateParam({ category: null })}
            className={`relative px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-all ${
              !category
                ? 'text-white'
                : 'qw-glass-btn-secondary'
            }`}
          >
            {!category && (
              <motion.span
                layoutId="category-active-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-full qw-glass-btn-primary"
              />
            )}
            <span className="relative z-10">All Categories</span>
          </button>
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => updateParam({ category: active ? null : cat })}
                className={`relative px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-all ${
                  active
                    ? 'text-white'
                    : 'qw-glass-btn-secondary'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="category-active-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full qw-glass-btn-primary"
                  />
                )}
                <span className="relative z-10">{cat}</span>
              </button>
            );
          })}
        </div>

        {/* Search & Filter Toolbar */}
        <div className="qw-glass-panel rounded-2xl p-4 mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            {/* Search */}
            <div className="lg:col-span-4 relative">
              <FiSearch className="w-4 h-4 text-slate-500 dark:text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
              <input
                type="search"
                aria-label="Search services"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search certificates, licences, tax..."
                className="qw-glass-input w-full pl-10 pr-3 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400"
              />
            </div>

            {/* Department Filter */}
            <div className="lg:col-span-3">
              <select
                aria-label="Filter by department"
                value={department}
                onChange={(e) => updateParam({ department: e.target.value || null })}
                className="qw-glass-input w-full px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:border-indigo-400"
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Mode Filter */}
            <div className="lg:col-span-2">
              <select
                aria-label="Filter by service mode"
                value={serviceMode}
                onChange={(e) => updateParam({ service_mode: e.target.value || null })}
                className="qw-glass-input w-full px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:border-indigo-400"
              >
                <option value="">All Modes</option>
                <option value="In-Person">In-Person</option>
                <option value="Online">Online</option>
                <option value="Hybrid">Hybrid</option>
              </select>
            </div>

            {/* Rating Filter */}
            <div className="lg:col-span-1">
              <select
                aria-label="Filter by minimum rating"
                value={minRating}
                onChange={(e) => updateParam({ min_rating: e.target.value || null })}
                className="qw-glass-input w-full px-2.5 py-2.5 rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:border-indigo-400"
              >
                <option value="">Rating</option>
                <option value="4.5">4.5★+</option>
                <option value="4.7">4.7★+</option>
                <option value="4.8">4.8★+</option>
              </select>
            </div>

            {/* Sort */}
            <div className="lg:col-span-2">
              <select
                aria-label="Sort services"
                value={ordering}
                onChange={(e) => updateParam({ ordering: e.target.value })}
                className="qw-glass-input w-full px-3 py-2.5 rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:border-indigo-400"
              >
                <option value="id">Default Order</option>
                <option value="fee">Fee: Low to High</option>
                <option value="-fee">Fee: High to Low</option>
                <option value="-rating">Highest Rated</option>
                <option value="duration_minutes">Fastest Duration</option>
                <option value="name">Name: A–Z</option>
              </select>
            </div>
          </div>

          {/* Active Filter Chips */}
          {activeFilters.length > 0 && (
            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 mr-1">
                <FiFilter className="w-3.5 h-3.5" /> Active:
              </span>
              {activeFilters.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.clear}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-medium hover:bg-indigo-100 dark:hover:bg-indigo-900 transition-colors"
                >
                  <span>{chip.label}</span>
                  <FiX className="w-3.5 h-3.5" />
                </button>
              ))}
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white ml-auto"
              >
                <FiRotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>
            </div>
          )}
        </div>

        {/* Service Results */}
        {servicesError ? (
          <ErrorRecovery message={servicesError} onRetry={fetchServices} />
        ) : loadingServices ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <ServiceCardSkeleton key={i} />
            ))}
          </div>
        ) : services.length === 0 ? (
          <div className="qw-glass-panel rounded-2xl p-12 text-center">
            <div className="w-12 h-12 rounded-2xl qw-glass-subpanel text-slate-500 dark:text-slate-300 flex items-center justify-center mx-auto mb-4">
              <FiSearch className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              {activeFilters.length > 0
                ? 'No matching services found'
                : 'No services published yet'}
            </h3>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
              {activeFilters.length > 0
                ? category
                  ? `There are currently no active services listed under ${category}. Try another category or reset your filters.`
                  : 'No services match your current search or filter criteria.'
                : 'No counter services have been published yet. Sign in or register as a Staff Officer to publish department services.'}
            </p>
            {activeFilters.length > 0 ? (
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-xl qw-glass-btn-primary text-sm font-medium"
              >
                <FiRotateCcw className="w-4 h-4" />
                <span>Reset All Filters</span>
              </button>
            ) : isStaffMember ? (
              <Link
                to="/counter/services/new"
                className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl qw-glass-btn-primary text-sm font-medium"
              >
                <span>Add First Service</span>
                <FiArrowRight className="w-4 h-4" />
              </Link>
            ) : !isAuthenticated ? (
              <Link
                to="/register"
                className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl qw-glass-btn-primary text-sm font-medium"
              >
                <span>Create Staff or Citizen Account</span>
                <FiArrowRight className="w-4 h-4" />
              </Link>
            ) : null}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {services.map((svc, idx) => (
                <ServiceCard key={svc.id} service={svc} index={idx} />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <nav
                aria-label="Services pagination"
                className="mt-10 flex items-center justify-between border-t border-slate-300/50 dark:border-white/15 pt-6"
              >
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 tabular-nums">
                  Page <span className="font-semibold text-slate-900 dark:text-white">{page}</span>{' '}
                  of <span className="font-semibold text-slate-900 dark:text-white">{totalPages}</span>
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateParam({ page: String(page - 1) }, false)}
                    className="qw-glass-btn-secondary inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium disabled:opacity-40"
                  >
                    <FiChevronLeft className="w-4 h-4" />
                    <span>Previous</span>
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => updateParam({ page: String(num) }, false)}
                      aria-current={num === page ? 'page' : undefined}
                      className={`w-9 h-9 rounded-xl text-xs font-medium tabular-nums ${
                        num === page
                          ? 'qw-glass-btn-primary'
                          : 'qw-glass-btn-secondary'
                      }`}
                    >
                      {num}
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => updateParam({ page: String(page + 1) }, false)}
                    className="qw-glass-btn-secondary inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium disabled:opacity-40"
                  >
                    <span>Next</span>
                    <FiChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </nav>
            )}
          </>
        )}
      </section>

      {/* BENEFITS & POPULAR SERVICES */}
      <section className="border-t border-slate-300/50 dark:border-white/15">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="qw-glass-panel rounded-3xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Why book appointments online?
              </h2>
              <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Designed for high-volume civic counters so citizens arrive precisely when their
                slot opens and staff manage queues smoothly.
              </p>

              <div className="mt-6 space-y-4">
                {[
                  {
                    icon: FiClock,
                    title: 'Confirmed Slot Windows',
                    desc: 'Eight daily 1-hour windows prevent counter bottlenecks and long physical lines.',
                  },
                  {
                    icon: FiShield,
                    title: 'Accurate Service Records',
                    desc: 'Official department, fee, and token details are preserved cleanly on every booking.',
                  },
                  {
                    icon: FiCheckCircle,
                    title: 'Flexible Self-Cancellation',
                    desc: 'Cancel eligible appointments directly from My Bookings before check-in closes.',
                  },
                ].map((benefit) => {
                  const Icon = benefit.icon;
                  return (
                    <div key={benefit.title} className="flex items-start gap-3.5">
                      <div className="p-2.5 rounded-xl qw-glass-subpanel text-teal-700 dark:text-teal-300 shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                          {benefit.title}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                          {benefit.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Featured Services in Current View
                </h3>
                <button
                  type="button"
                  onClick={scrollToCatalog}
                  className="text-xs font-medium text-indigo-700 dark:text-sky-300 hover:underline"
                >
                  View full catalog
                </button>
              </div>
              {popularPreview.length > 0 ? (
                <div className="space-y-3">
                  {popularPreview.map((item) => (
                    <Link
                      key={item.id}
                      to={`/services/${item.id}`}
                      state={{ fromSearch: location.search }}
                      className="qw-glass-card flex items-center justify-between gap-4 p-4 rounded-2xl"
                    >
                      <div className="min-w-0">
                        <p className="text-xs text-teal-700 dark:text-teal-300 font-medium">
                          {item.category} · {item.department}
                        </p>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                          {item.name}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-sky-300 whitespace-nowrap shrink-0">
                        <span>Check Slots</span>
                        <FiArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {activeFilters.length > 0
                    ? 'No featured services in this filter view. Adjust filters above to inspect published services.'
                    : 'Featured services will appear here automatically once counter staff publish services.'}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
