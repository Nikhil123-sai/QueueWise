import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { BeatLoader } from 'react-spinners';
import { FiArrowLeft, FiSave } from 'react-icons/fi';
import { apiFetch, ApiError, FieldErrors, unwrapResults } from '../../api';
import { StaffLayout } from '../../components/Layout/StaffLayout';
import { PageLoader } from '../../components/Loader/Loader';
import { useAuth } from '../../context/AuthContext';
import { Department, PaginatedResponse } from '../../types';
import { normalizeService } from '../../utils/format';
import { validateServiceRating } from '../../utils/validation';

const CATEGORIES = [
  'Certificates',
  'Licences',
  'Property & Tax',
  'Health Services',
  'Pension Services',
];

export function ServiceFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();

  const [departments, setDepartments] = useState<Department[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [department, setDepartment] = useState(user?.department || 'Civil Registration');
  const [category, setCategory] = useState('Certificates');
  const [fee, setFee] = useState('150');
  const [durationMinutes, setDurationMinutes] = useState('20');
  const [capacityPerSlot, setCapacityPerSlot] = useState('4');
  const [rating, setRating] = useState('4.8');
  const [imageUrl, setImageUrl] = useState('');
  const [serviceMode, setServiceMode] = useState<'In-Person' | 'Online' | 'Hybrid'>('In-Person');
  const [isPriority, setIsPriority] = useState(false);

  useEffect(() => {
    apiFetch<Department[] | PaginatedResponse<Department>>('/api/departments/')
      .then((res) => setDepartments(unwrapResults(res).items.filter(d=>d.name===user?.department)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isEdit || !id) return;
    setLoadingInitial(true);
    apiFetch<Record<string, unknown>>(`/api/counter/services/${id}/`)
      .then((raw) => {
        const svc = normalizeService(raw, 'staff');
        setName(svc.name);
        setDescription(svc.description);
        setDepartment(svc.department);
        setCategory(svc.category);
        setFee(String(svc.fee));
        setDurationMinutes(String(svc.duration_minutes));
        setCapacityPerSlot(String(svc.capacity_per_slot));
        setRating(String(svc.rating));
        setImageUrl(svc.image || '');
        setServiceMode((svc.service_mode as 'In-Person' | 'Online' | 'Hybrid') || 'In-Person');
        setIsPriority(svc.is_priority);
      })
      .catch((err) => {
        toast.error(err instanceof ApiError ? err.detail : 'Unable to load service.');
        navigate('/counter/services');
      })
      .finally(() => setLoadingInitial(false));
  }, [isEdit, id, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const errors: FieldErrors = {};
    if (!name.trim()) errors.name = ['Service name is required.'];
    if (!description.trim()) errors.description = ['Description is required.'];
    if (!department.trim()) errors.department = ['Department is required.'];
    const feeVal = Number.parseFloat(fee);
    if (!Number.isFinite(feeVal) || feeVal < 0) errors.fee = ['Fee must be 0 or greater.'];
    const durVal = Number.parseInt(durationMinutes, 10);
    if (!Number.isFinite(durVal) || durVal < 5) {
      errors.duration_minutes = ['Duration must be at least 5 minutes.'];
    }
    const capVal = Number.parseInt(capacityPerSlot, 10);
    if (!Number.isFinite(capVal) || capVal < 1) {
      errors.capacity_per_slot = ['Capacity per slot must be at least 1.'];
    }
    if (!validateServiceRating(rating)) {
      errors.rating = ['Rating must be between 1.0 and 5.0.'];
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        department,
        category,
        fee: feeVal.toFixed(2),
        duration_minutes: durVal,
        capacity_per_slot: capVal,
        rating: Number.parseFloat(rating).toFixed(1),
        image_url: imageUrl.trim(),
        service_mode: serviceMode,
        is_priority: isPriority,
      };

      if (isEdit && id) {
        await apiFetch(`/api/counter/services/${id}/`, { method: 'PUT', body: payload });
        toast.success('Service updated successfully.');
      } else {
        await apiFetch('/api/counter/services/', { method: 'POST', body: payload });
        toast.success('Service created successfully.');
      }
      navigate('/counter/services');
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors);
        toast.error(err.detail);
      } else {
        toast.error('Failed to save service.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingInitial) {
    return (
      <StaffLayout>
        <PageLoader message="Loading service configuration..." />
      </StaffLayout>
    );
  }

  return (
    <StaffLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <Link
          to="/counter/services"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
        >
          <FiArrowLeft className="w-4 h-4" />
          <span>Back to My Services</span>
        </Link>

        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
            {isEdit ? 'Edit Service' : 'Add New Service'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Configure service pricing, slot duration, capacity, and priority access.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="qw-glass-panel rounded-3xl p-6 sm:p-8 space-y-6"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2">
              <label
                htmlFor="svc-name"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Service Name
              </label>
              <input
                id="svc-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Digital Residency Certificate"
                className="qw-glass-input w-full px-4 py-2.5 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-400"
              />
              {fieldErrors.name?.[0] && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-300">{fieldErrors.name[0]}</p>
              )}
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="svc-desc"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Description
              </label>
              <textarea
                id="svc-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe required documents and processing scope..."
                className="qw-glass-input w-full px-4 py-2.5 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-400"
              />
              {fieldErrors.description?.[0] && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-300">{fieldErrors.description[0]}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="svc-department"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Department
              </label>
              <select
                id="svc-department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="qw-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-slate-900 dark:text-slate-100"
              >
                {departments.length > 0 ? (
                  departments.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))
                ) : (
                  <option value={department}>{department}</option>
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="svc-category"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Category
              </label>
              <select
                id="svc-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="qw-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-slate-900 dark:text-slate-100"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="svc-fee"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Fee (INR)
              </label>
              <input
                id="svc-fee"
                type="number"
                min="0"
                step="0.01"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                className="qw-glass-input w-full px-4 py-2.5 rounded-xl text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
              {fieldErrors.fee?.[0] && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-300">{fieldErrors.fee[0]}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="svc-duration"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Duration (Minutes)
              </label>
              <input
                id="svc-duration"
                type="number"
                min="5"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="qw-glass-input w-full px-4 py-2.5 rounded-xl text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
              {fieldErrors.duration_minutes?.[0] && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-300">{fieldErrors.duration_minutes[0]}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="svc-capacity"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Capacity per Slot
              </label>
              <input
                id="svc-capacity"
                type="number"
                min="1"
                value={capacityPerSlot}
                onChange={(e) => setCapacityPerSlot(e.target.value)}
                className="qw-glass-input w-full px-4 py-2.5 rounded-xl text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
              {fieldErrors.capacity_per_slot?.[0] && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-300">{fieldErrors.capacity_per_slot[0]}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="svc-rating"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Rating (1.0 – 5.0)
              </label>
              <input
                id="svc-rating"
                type="number"
                min="1"
                max="5"
                step="0.1"
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                className="qw-glass-input w-full px-4 py-2.5 rounded-xl text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
              {fieldErrors.rating?.[0] && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-300">{fieldErrors.rating[0]}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="svc-mode"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Service Mode
              </label>
              <select
                id="svc-mode"
                value={serviceMode}
                onChange={(e) =>
                  setServiceMode(e.target.value as 'In-Person' | 'Online' | 'Hybrid')
                }
                className="qw-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="In-Person">In-Person</option>
                <option value="Online">Online</option>
                <option value="Hybrid">Hybrid</option>
              </select>
            </div>

            <div className="flex items-end pb-1">
              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isPriority}
                  onChange={(e) => setIsPriority(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Priority Express Service (Authenticated access only)
                </span>
              </label>
            </div>

          </div>

          <div className="pt-4 border-t border-slate-200/60 dark:border-white/15 flex items-center justify-end gap-3">
            <Link
              to="/counter/services"
              className="qw-glass-btn-secondary px-4 py-2.5 rounded-xl text-sm font-medium"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="qw-glass-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium disabled:opacity-60"
            >
              {submitting ? (
                <BeatLoader color="#ffffff" size={8} />
              ) : (
                <>
                  <FiSave className="w-4 h-4" />
                  <span>{isEdit ? 'Save Changes' : 'Create Service'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </StaffLayout>
  );
}
