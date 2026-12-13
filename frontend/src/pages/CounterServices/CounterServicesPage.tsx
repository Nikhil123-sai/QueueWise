import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiEdit2, FiPlus, FiTrash2 } from 'react-icons/fi';
import { apiFetch, ApiError, unwrapResults } from '../../api';
import { ErrorRecovery } from '../../components/ErrorRecovery/ErrorRecovery';
import { StaffLayout } from '../../components/Layout/StaffLayout';
import { TableSkeleton } from '../../components/Loader/Loader';
import { ConfirmModal } from '../../components/Modal/ConfirmModal';
import { PaginatedResponse, ServiceItem } from '../../types';
import { formatDuration, formatINR, normalizeService } from '../../utils/format';

export function CounterServicesPage() {
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<ServiceItem | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<PaginatedResponse<Record<string, unknown>>>(
        '/api/counter/services/'
      );
      const { items } = unwrapResults(data);
      // Read image_url from staff service list
      setServices(items.map((raw) => normalizeService(raw, 'staff')));
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to load counter services.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const handleWithdraw = async () => {
    if (!withdrawTarget) return;
    setWithdrawing(true);
    try {
      await apiFetch(`/api/counter/services/${withdrawTarget.id}/`, {
        method: 'DELETE',
      });
      setServices((prev) => prev.filter((s) => s.id !== withdrawTarget.id));
      toast.success(`Withdrew "${withdrawTarget.name}"`);
      setWithdrawTarget(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.detail : 'Unable to withdraw service.');
    } finally {
      setWithdrawing(false);
    }
  };

  return (
    <StaffLayout>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
              My Counter Services
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Add, update, or withdraw services managed by your counter.
            </p>
          </div>
          <Link
            to="/counter/services/new"
            className="qw-glass-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap self-start sm:self-auto"
          >
            <FiPlus className="w-4 h-4" />
            <span>Add Service</span>
          </Link>
        </div>

        {error ? (
          <ErrorRecovery message={error} onRetry={loadServices} />
        ) : loading ? (
          <TableSkeleton rows={5} />
        ) : services.length === 0 ? (
          <div className="qw-glass-panel rounded-3xl p-12 text-center">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              No services registered under your counter
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Create your first service to open appointment slots for citizens.
            </p>
            <Link
              to="/counter/services/new"
              className="qw-glass-btn-primary mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium"
            >
              <FiPlus className="w-4 h-4" />
              <span>Add Service</span>
            </Link>
          </div>
        ) : (
          <div className="qw-glass-panel rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/70 dark:border-white/15 bg-white/40 dark:bg-white/5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <th className="py-3.5 px-4">Service</th>
                    <th className="py-3.5 px-4">Category & Mode</th>
                    <th className="py-3.5 px-4 text-right">Fee</th>
                    <th className="py-3.5 px-4 text-right">Duration</th>
                    <th className="py-3.5 px-4 text-right">Capacity</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-sm">
                  {services.map((svc) => (
                    <tr
                      key={svc.id}
                      className="hover:bg-white/45 dark:hover:bg-white/10 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {svc.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-300">
                            {svc.department}
                            {svc.is_priority ? ' · Priority' : ''}
                          </p>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-200">
                        {svc.category} · {svc.service_mode}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                        {formatINR(svc.fee)}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-600 dark:text-slate-200 tabular-nums whitespace-nowrap">
                        {formatDuration(svc.duration_minutes)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-slate-700 dark:text-slate-200 tabular-nums">
                        {svc.capacity_per_slot}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/counter/services/${svc.id}/edit`}
                            className="qw-glass-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium"
                          >
                            <FiEdit2 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </Link>
                          <button
                            type="button"
                            onClick={() => setWithdrawTarget(svc)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-500/15 dark:bg-red-500/20 border border-red-400/40 hover:bg-red-500/25 text-xs font-medium text-red-700 dark:text-red-200 transition-colors"
                          >
                            <FiTrash2 className="w-3.5 h-3.5" />
                            <span>Withdraw</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(withdrawTarget)}
        title={`Withdraw "${withdrawTarget?.name || ''}"?`}
        description="Withdrawing removes this service from the public booking catalog. Existing historical bookings remain intact."
        confirmLabel="Withdraw Service"
        cancelLabel="Keep Service"
        loading={withdrawing}
        onConfirm={handleWithdraw}
        onCancel={() => !withdrawing && setWithdrawTarget(null)}
      />
    </StaffLayout>
  );
}
