import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  FiActivity,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiDollarSign,
  FiLayers,
  FiRefreshCw,
  FiUsers,
} from 'react-icons/fi';
import { apiFetch, ApiError } from '../../api';
import { ErrorRecovery } from '../../components/ErrorRecovery/ErrorRecovery';
import { StaffLayout } from '../../components/Layout/StaffLayout';
import { DashboardSkeleton } from '../../components/Loader/Loader';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { useTheme } from '../../context/ThemeContext';
import { useAnimatedCounter } from '../../hooks/useAnimatedCounter';
import { StaffDashboardData } from '../../types';
import { formatINR, toNumber } from '../../utils/format';
import { ALL_BOOKING_STATUSES, getStatusMeta } from '../../utils/status';

function AnimatedNumber({ value, suffix = '' }: { value: number; suffix?: string }) {
  const animated = useAnimatedCounter(value);
  return (
    <span className="tabular-nums">
      {animated.toLocaleString('en-IN')}
      {suffix}
    </span>
  );
}

export function CounterDashboardPage() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [data, setData] = useState<StaffDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<StaffDashboardData>('/api/counter/dashboard/');
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.detail : 'Unable to load counter dashboard analytics.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const statusMap = new Map(
    (data?.status_breakdown || []).map((item) => [item.status, item.count])
  );
  const normalizedBreakdown = ALL_BOOKING_STATUSES.map((st) => ({
    status: st,
    label: getStatusMeta(st).label,
    color: getStatusMeta(st).chartColor,
    count: statusMap.get(st) ?? 0,
  }));
  const donutData = normalizedBreakdown.filter((item) => item.count > 0);

  return (
    <StaffLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
              {data?.department || 'Staff Counter Analytics'}
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
              {data?.counter_name || 'Counter Overview'}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={loadDashboard}
              disabled={loading}
              className="qw-glass-btn-secondary inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium"
            >
              <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <Link
              to="/counter/queue"
              className="qw-glass-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium"
            >
              <span>Open Live Queue</span>
            </Link>
          </div>
        </div>

        {error ? (
          <ErrorRecovery message={error} onRetry={loadDashboard} />
        ) : loading || !data ? (
          <DashboardSkeleton />
        ) : (
          <>
            {/* 7 KPI Cards from Server Response (4 + 3 balanced rows) */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    label: 'Total Bookings',
                    value: <AnimatedNumber value={data.kpis.total_bookings} />,
                    icon: FiLayers,
                    tone: 'text-indigo-600 dark:text-indigo-300',
                  },
                  {
                    label: "Today's Appointments",
                    value: <AnimatedNumber value={data.kpis.today_bookings} />,
                    icon: FiCalendar,
                    tone: 'text-sky-600 dark:text-sky-300',
                  },
                  {
                    label: 'Waiting in Queue',
                    value: <AnimatedNumber value={data.kpis.waiting_count} />,
                    icon: FiUsers,
                    tone: 'text-purple-600 dark:text-purple-300',
                  },
                  {
                    label: 'Currently Serving',
                    value: <AnimatedNumber value={data.kpis.serving_count} />,
                    icon: FiActivity,
                    tone: 'text-orange-600 dark:text-amber-300',
                  },
                ].map((kpi, idx) => {
                  const Icon = kpi.icon;
                  return (
                    <motion.div
                      key={kpi.label}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: idx * 0.03 }}
                      className="qw-glass-card rounded-3xl p-5 flex items-start justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          {kpi.label}
                        </p>
                        <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                          {kpi.value}
                        </p>
                      </div>
                      <span className={`p-2.5 rounded-xl qw-glass-subpanel shrink-0 ${kpi.tone}`}>
                        <Icon className="w-4 h-4" />
                      </span>
                    </motion.div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  {
                    label: 'Completed Served',
                    value: <AnimatedNumber value={data.kpis.served_count} />,
                    icon: FiCheckCircle,
                    tone: 'text-emerald-600 dark:text-emerald-300',
                  },
                  {
                    label: 'Total Revenue',
                    value: (
                      <span className="font-mono tabular-nums">
                        {formatINR(toNumber(data.kpis.total_revenue))}
                      </span>
                    ),
                    icon: FiDollarSign,
                    tone: 'text-teal-700 dark:text-teal-300',
                  },
                  {
                    label: 'Avg. Wait Time',
                    value: <AnimatedNumber value={data.kpis.avg_wait_minutes} suffix=" min" />,
                    icon: FiClock,
                    tone: 'text-slate-700 dark:text-slate-200',
                  },
                ].map((kpi, idx) => {
                  const Icon = kpi.icon;
                  return (
                    <motion.div
                      key={kpi.label}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: (idx + 4) * 0.03 }}
                      className="qw-glass-card rounded-3xl p-5 flex items-start justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          {kpi.label}
                        </p>
                        <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                          {kpi.value}
                        </p>
                      </div>
                      <span className={`p-2.5 rounded-xl qw-glass-subpanel shrink-0 ${kpi.tone}`}>
                        <Icon className="w-4 h-4" />
                      </span>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* 7-Day Booked vs Served Bar Chart */}
              <div className="lg:col-span-7 qw-glass-panel rounded-3xl p-6">
                <div className="mb-4">
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    7-Day Booked vs. Served
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-300 mt-0.5">
                    Daily appointment volume across all seven calendar days
                  </p>
                </div>

                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.weekly_trend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={isDark ? 'rgba(255,255,255,0.16)' : '#cbd5e1'}
                        strokeOpacity={isDark ? 0.65 : 0.6}
                      />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: isDark ? '#cbd5e1' : '#475569' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: isDark ? '#cbd5e1' : '#475569' }} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '14px',
                          backgroundColor: isDark ? 'rgba(16, 23, 46, 0.90)' : 'rgba(255, 255, 255, 0.92)',
                          borderColor: isDark ? 'rgba(255, 255, 255, 0.30)' : 'rgba(255, 255, 255, 0.92)',
                          backdropFilter: 'blur(12px)',
                          boxShadow: '0 10px 25px rgba(0, 0, 0, 0.25)',
                          color: isDark ? '#f8fafc' : '#0f172a',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px', color: isDark ? '#e2e8f0' : '#334155' }} />
                      <Bar
                        dataKey="booked"
                        name="Booked"
                        fill="#6366f1"
                        radius={[6, 6, 0, 0]}
                        animationDuration={500}
                      />
                      <Bar
                        dataKey="served"
                        name="Served"
                        fill="#14b8a6"
                        radius={[6, 6, 0, 0]}
                        animationDuration={500}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Status Donut + All 6 Status Breakdown */}
              <div className="lg:col-span-5 qw-glass-panel rounded-3xl p-6">
                <div className="mb-4">
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Booking Status Breakdown
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-300 mt-0.5">
                    Distribution across all six workflow states
                  </p>
                </div>

                <div className="h-48 w-full">
                  {donutData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={donutData}
                          dataKey="count"
                          nameKey="label"
                          innerRadius={48}
                          outerRadius={76}
                          paddingAngle={3}
                          animationDuration={500}
                        >
                          {donutData.map((entry) => (
                            <Cell key={entry.status} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            borderRadius: '14px',
                            backgroundColor: isDark ? 'rgba(16, 23, 46, 0.90)' : 'rgba(255, 255, 255, 0.92)',
                            borderColor: isDark ? 'rgba(255, 255, 255, 0.30)' : 'rgba(255, 255, 255, 0.92)',
                            backdropFilter: 'blur(12px)',
                            boxShadow: '0 10px 25px rgba(0, 0, 0, 0.25)',
                            color: isDark ? '#f8fafc' : '#0f172a',
                            fontSize: '12px',
                          }}
                          itemStyle={{ color: isDark ? '#f8fafc' : '#0f172a' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-sm text-slate-500 dark:text-slate-300">
                      No status records yet.
                    </div>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5 pt-4 border-t border-slate-200/60 dark:border-white/15">
                  {normalizedBreakdown.map((item) => (
                    <div
                      key={item.status}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <StatusBadge status={item.status} />
                      <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                        {item.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Busiest Slots & Busiest Services */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="qw-glass-panel rounded-3xl p-6">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
                  Busiest Appointment Slots
                </h2>
                {data.busiest_slots.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-300">No slot activity recorded.</p>
                ) : (
                  <div className="space-y-3">
                    {data.busiest_slots.map((slot) => (
                      <div
                        key={slot.time_slot}
                        className="flex items-center justify-between py-2 border-b last:border-b-0 border-slate-200/60 dark:border-white/15 text-sm"
                      >
                        <span className="font-mono font-medium text-slate-800 dark:text-slate-100">
                          {slot.time_slot}
                        </span>
                        <span className="font-mono font-semibold text-indigo-600 dark:text-sky-300 tabular-nums">
                          {slot.count} bookings
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="qw-glass-panel rounded-3xl p-6">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
                  Busiest Services
                </h2>
                {data.busiest_services.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-300">No service bookings recorded.</p>
                ) : (
                  <div className="space-y-3">
                    {data.busiest_services.map((svc) => (
                      <div
                        key={svc.service_id}
                        className="flex items-center justify-between gap-4 py-2 border-b last:border-b-0 border-slate-200/60 dark:border-white/15 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 dark:text-white truncate">
                            {svc.service_name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-300 tabular-nums">
                            {svc.count} bookings
                          </p>
                        </div>
                        <span className="font-mono font-semibold text-teal-700 dark:text-teal-300 tabular-nums shrink-0">
                          {formatINR(svc.revenue)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </StaffLayout>
  );
}
