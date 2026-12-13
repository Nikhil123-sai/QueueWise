import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { BeatLoader } from 'react-spinners';
import {
  FiAlertCircle,
  FiArrowRight,
  FiCheck,
  FiEye,
  FiEyeOff,
  FiGrid,
  FiLayers,
  FiLock,
  FiMail,
  FiShield,
  FiUser,
} from 'react-icons/fi';
import { apiFetch, ApiError, FieldErrors, unwrapResults } from '../../api';
import { GlassTiltCard } from '../../components/GlassTiltCard/GlassTiltCard';
import { useAuth } from '../../context/AuthContext';
import { Department, PaginatedResponse } from '../../types';
import { evaluatePasswordStrength, validateEmail } from '../../utils/validation';

const ROLE_BENEFITS = {
  citizen: [
    {
      id: 'priority',
      title: 'Priority Express Desks',
      detail: 'Unlock fast-track service categories and dedicated same-day verification lanes.',
    },
    {
      id: 'control',
      title: 'Self-Service Cancellation',
      detail: 'Reschedule or cancel upcoming reservations cleanly before your slot window opens.',
    },
    {
      id: 'tracking',
      title: 'Live Queue Position',
      detail: 'Follow your active digital token from booking confirmation to desk completion.',
    },
  ],
  staff: [
    {
      id: 'publish',
      title: 'Publish Department Services',
      detail: 'Add, update, and manage public or priority service offerings with slot capacities.',
    },
    {
      id: 'dispatch',
      title: 'Sequential Queue Dispatch',
      detail: 'Check in arriving citizens, call forward tokens, and complete desk sessions.',
    },
    {
      id: 'analytics',
      title: 'Counter Analytics Dashboard',
      detail: 'Monitor real bookings, completed services, and revenue for your assigned department.',
    },
  ],
} as const;

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState<'citizen' | 'staff'>('citizen');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [department, setDepartment] = useState('');
  const [counterName, setCounterName] = useState('');

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [generalError, setGeneralError] = useState('');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [activeBenefit, setActiveBenefit] = useState<string>('priority');

  useEffect(() => {
    let mounted = true;
    apiFetch<Department[] | PaginatedResponse<Department>>('/api/departments/', {
      skipAuth: true,
    })
      .then((res) => {
        if (!mounted) return;
        const { items } = unwrapResults(res);
        setDepartments(items);
        if (items.length > 0) {
          setDepartment((prev) => prev || items[0].name);
        }
      })
      .catch(() => {
        // Non-blocking fallback
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const firstId = ROLE_BENEFITS[role][0].id;
    setActiveBenefit(firstId);
  }, [role]);

  const strength = evaluatePasswordStrength(password);
  const isStaff = role === 'staff';

  const clientErrors: Record<string, string> = {};
  if (touched.username && username.trim().length < 3) {
    clientErrors.username = 'Username must be at least 3 characters.';
  }
  if (touched.email && !validateEmail(email)) {
    clientErrors.email = 'Please enter a valid email address.';
  }
  if (isStaff && touched.department && !department.trim()) {
    clientErrors.department = 'Please select a department for your counter.';
  }
  if (touched.password && password.length < 8) {
    clientErrors.password = 'Password must be at least 8 characters.';
  }
  if (touched.confirmPassword && confirmPassword !== password) {
    clientErrors.confirm_password = 'Passwords do not match.';
  }

  const getFieldError = (field: string): string | undefined => {
    return serverErrors[field]?.[0] || clientErrors[field];
  };

  const strengthColors = [
    'bg-slate-200 dark:bg-slate-800',
    'bg-red-500',
    'bg-amber-500',
    'bg-teal-500',
    'bg-emerald-600',
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({
      username: true,
      email: true,
      department: true,
      password: true,
      confirmPassword: true,
    });
    setServerErrors({});
    setGeneralError('');

    if (
      username.trim().length < 3 ||
      !validateEmail(email) ||
      (isStaff && !department.trim()) ||
      password.length < 8 ||
      confirmPassword !== password
    ) {
      return;
    }

    setSubmitting(true);
    try {
      await register({
        username: username.trim(),
        email: email.trim(),
        password,
        confirm_password: confirmPassword,
        role,
        is_staff_member: isStaff,
        ...(isStaff
          ? {
              department: department.trim(),
              counter_name: counterName.trim() || undefined,
            }
          : {}),
      });
      toast.success(isStaff?'Request submitted. An administrator will review staff access.':'Account created! Please sign in.');
      navigate('/login', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setServerErrors(err.fieldErrors);
        if (Object.keys(err.fieldErrors).length === 0) {
          setGeneralError(err.detail);
        }
        toast.error(err.detail);
      } else {
        setGeneralError('Registration failed. Please try again.');
        toast.error('Registration failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const displayName = username.trim() || (isStaff ? 'Counter Officer' : 'New Citizen');
  const avatarInitial = displayName.charAt(0).toUpperCase();
  const isReadyToCreate =
    username.trim().length >= 3 &&
    validateEmail(email) &&
    (!isStaff || Boolean(department.trim())) &&
    password.length >= 8 &&
    confirmPassword === password;
  const benefitList = ROLE_BENEFITS[role];
  const currentBenefit = benefitList.find((b) => b.id === activeBenefit) || benefitList[0];

  return (
    <div className="min-h-[calc(100vh-4rem)] grid grid-cols-1 lg:grid-cols-2 qw-app-canvas">
      {/* Left Interactive Digital Pass & Role Benefits Panel */}
      <div className="hidden lg:flex relative overflow-hidden border-r border-white/60 dark:border-white/15 p-10 xl:p-12 flex-col justify-center gap-6 text-slate-900 dark:text-white transition-colors duration-300">
        {/* Live 3D Digital Pass Preview */}
        <GlassTiltCard maxTilt={4} className="qw-glass-panel rounded-3xl p-7 max-w-xl w-full">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-semibold text-teal-700 dark:text-teal-300">
              {isStaff ? 'Live Staff Counter Pass Preview' : 'Live Citizen Pass Preview'}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                isReadyToCreate
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-400/40'
                  : 'qw-glass-subpanel text-slate-600 dark:text-slate-300'
              }`}
            >
              <FiShield className="w-3 h-3" />
              {isReadyToCreate ? 'Ready to Issue' : 'Profile Setup'}
            </span>
          </div>

          <div className="mt-5 flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl qw-glass-btn-primary flex items-center justify-center font-display text-2xl font-bold shrink-0">
              {avatarInitial}
            </div>
            <div className="min-w-0">
              <p className="font-display text-xl font-bold text-slate-900 dark:text-white truncate">
                @{displayName}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 truncate mt-0.5">
                {email.trim() || 'Enter your email address'}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 pt-4 border-t border-slate-200/70 dark:border-white/15 text-xs">
            <div className="qw-glass-subpanel rounded-xl p-3">
              <span className="text-slate-500 dark:text-slate-300 block">
                {isStaff ? 'Assigned Department' : 'Account Tier'}
              </span>
              <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block truncate">
                {isStaff ? department || 'Select department' : 'Citizen Access'}
              </span>
            </div>
            <div className="qw-glass-subpanel rounded-xl p-3">
              <span className="text-slate-500 dark:text-slate-300 block">Security Score</span>
              <span className="font-semibold text-slate-900 dark:text-white mt-0.5 block">
                {password ? strength.label : 'Awaiting Password'}
              </span>
            </div>
          </div>
        </GlassTiltCard>

        {/* Interactive Selectable Role Benefits */}
        <GlassTiltCard maxTilt={3} className="qw-glass-panel rounded-3xl p-7 max-w-xl w-full">
          <h1 className="font-display text-2xl xl:text-3xl font-bold tracking-tight leading-snug text-balance">
            {isStaff
              ? 'Launch your counter desk, publish services, and call queues live.'
              : 'Book public services in minutes and follow your turn from anywhere.'}
          </h1>

          <div className="mt-5 space-y-2">
            {benefitList.map((benefit) => {
              const selected = benefit.id === activeBenefit;
              return (
                <button
                  key={benefit.id}
                  type="button"
                  onClick={() => setActiveBenefit(benefit.id)}
                  className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-left text-sm transition-all ${
                    selected
                      ? 'qw-glass-btn-primary'
                      : 'qw-glass-subpanel text-slate-800 dark:text-slate-100 hover:border-indigo-400/60'
                  }`}
                >
                  <span className="flex items-center gap-2.5 font-semibold">
                    <FiCheck
                      className={`w-4 h-4 shrink-0 ${
                        selected ? 'text-white' : 'text-teal-600 dark:text-teal-400'
                      }`}
                    />
                    {benefit.title}
                  </span>
                  <span className="text-[11px] opacity-80">Inspect</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.p
              key={currentBenefit.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="mt-4 text-xs text-slate-600 dark:text-slate-200 leading-relaxed"
            >
              {currentBenefit.detail}
            </motion.p>
          </AnimatePresence>
        </GlassTiltCard>
      </div>

      {/* Right Interactive 3D Glass Registration Form */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md"
        >
          <GlassTiltCard maxTilt={2.5} className="w-full qw-glass-panel rounded-3xl p-7 sm:p-8">
            {/* Segmented Auth Mode Switcher */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl qw-glass-subpanel mb-6">
              <Link
                to="/login"
                className="py-2 px-3 rounded-xl text-xs font-semibold text-center text-slate-700 dark:text-slate-200 hover:bg-white/50 dark:hover:bg-white/10 transition-colors"
              >
                Sign In
              </Link>
              <span className="qw-glass-btn-primary py-2 px-3 rounded-xl text-xs font-semibold text-center">
                Create Account
              </span>
            </div>

            <div className="mb-5">
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
                Create your account
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                Choose Citizen or Staff Counter Officer access to get started.
              </p>
            </div>

            {generalError && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-xl bg-red-50/90 dark:bg-red-950/60 border border-red-200 dark:border-red-900 flex items-start gap-2.5 text-sm text-red-700 dark:text-red-300"
              >
                <FiAlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{generalError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {/* Role Selector */}
              <div>
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Account Type
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('citizen')}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all ${
                      role === 'citizen'
                        ? 'qw-glass-btn-primary'
                        : 'qw-glass-subpanel text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <FiUser className="w-3.5 h-3.5" />
                    <span>Citizen</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('staff')}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all ${
                      role === 'staff'
                        ? 'qw-glass-btn-primary'
                        : 'qw-glass-subpanel text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <FiGrid className="w-3.5 h-3.5" />
                    <span>Staff Officer</span>
                  </button>
                </div>
              </div>

              {/* Staff Department & Counter Name */}
              <AnimatePresence initial={false}>
                {isStaff && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-4 overflow-hidden"
                  >
                    <div>
                      <label
                        htmlFor="reg-department"
                        className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                      >
                        Assigned Department
                      </label>
                      <div className="relative">
                        <FiLayers className="w-4 h-4 text-slate-500 dark:text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                        <select
                          id="reg-department"
                          value={department}
                          onChange={(e) => {
                            setDepartment(e.target.value);
                            setServerErrors((s) => ({ ...s, department: [] }));
                          }}
                          className="qw-glass-input w-full pl-10 pr-4 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400"
                        >
                          {departments.length === 0 ? (
                            <option value="">Loading departments...</option>
                          ) : (
                            departments.map((d) => (
                              <option key={d.id} value={d.name}>
                                {d.name}
                              </option>
                            ))
                          )}
                        </select>
                      </div>
                      {getFieldError('department') && (
                        <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                          {getFieldError('department')}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="reg-counter-name"
                        className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                      >
                        Counter Desk Label (Optional)
                      </label>
                      <input
                        id="reg-counter-name"
                        type="text"
                        value={counterName}
                        onChange={(e) => {
                          setCounterName(e.target.value);
                          setServerErrors((s) => ({ ...s, counter_name: [] }));
                        }}
                        placeholder="e.g., Counter 01 — Main Hall"
                        className="qw-glass-input w-full px-4 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-400"
                      />
                      {getFieldError('counter_name') && (
                        <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                          {getFieldError('counter_name')}
                        </p>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Username */}
              <div>
                <label
                  htmlFor="reg-username"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Username
                </label>
                <div className="relative">
                  <FiUser className="w-4 h-4 text-slate-500 dark:text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                  <input
                    id="reg-username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setServerErrors((s) => ({ ...s, username: [] }));
                    }}
                    onBlur={() => setTouched((t) => ({ ...t, username: true }))}
                    placeholder="Choose a unique username"
                    className={`qw-glass-input w-full pl-10 pr-4 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                      getFieldError('username')
                        ? 'border-red-400 focus:ring-red-500/20'
                        : 'focus:border-indigo-400 focus:ring-indigo-500/20'
                    }`}
                  />
                </div>
                {getFieldError('username') && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {getFieldError('username')}
                  </p>
                )}
              </div>

              {/* Email */}
              <div>
                <label
                  htmlFor="reg-email"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <FiMail className="w-4 h-4 text-slate-500 dark:text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setServerErrors((s) => ({ ...s, email: [] }));
                    }}
                    onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                    placeholder="you@example.com"
                    className={`qw-glass-input w-full pl-10 pr-4 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                      getFieldError('email')
                        ? 'border-red-400 focus:ring-red-500/20'
                        : 'focus:border-indigo-400 focus:ring-indigo-500/20'
                    }`}
                  />
                </div>
                {getFieldError('email') && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {getFieldError('email')}
                  </p>
                )}
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <FiLock className="w-4 h-4 text-slate-500 dark:text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setServerErrors((s) => ({ ...s, password: [] }));
                    }}
                    onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                    placeholder="Minimum 8 characters"
                    className={`qw-glass-input w-full pl-10 pr-11 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                      getFieldError('password')
                        ? 'border-red-400 focus:ring-red-500/20'
                        : 'focus:border-indigo-400 focus:ring-indigo-500/20'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 z-10 p-1 text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white"
                  >
                    {showPassword ? <FiEyeOff className="w-4 h-4" /> : <FiEye className="w-4 h-4" />}
                  </button>
                </div>
                {getFieldError('password') && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {getFieldError('password')}
                  </p>
                )}

                <div className="mt-2.5 space-y-1.5">
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className={`h-1.5 rounded-full transition-colors duration-200 ${
                          strength.score >= step
                            ? strengthColors[strength.score]
                            : 'bg-slate-200 dark:bg-slate-800'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-300">
                    <span>
                      Strength:{' '}
                      <strong className="text-slate-700 dark:text-white">{strength.label}</strong>
                    </span>
                    <span>8+ chars · Upper · Number · Symbol</span>
                  </div>
                </div>
              </div>

              {/* Confirm Password */}
              <div>
                <label
                  htmlFor="reg-confirm-password"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <FiLock className="w-4 h-4 text-slate-500 dark:text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                  <input
                    id="reg-confirm-password"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setServerErrors((s) => ({ ...s, confirm_password: [] }));
                    }}
                    onBlur={() => setTouched((t) => ({ ...t, confirmPassword: true }))}
                    placeholder="Re-enter your password"
                    className={`qw-glass-input w-full pl-10 pr-11 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                      getFieldError('confirm_password')
                        ? 'border-red-400 focus:ring-red-500/20'
                        : 'focus:border-indigo-400 focus:ring-indigo-500/20'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((s) => !s)}
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 z-10 p-1 text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white"
                  >
                    {showConfirm ? <FiEyeOff className="w-4 h-4" /> : <FiEye className="w-4 h-4" />}
                  </button>
                </div>
                {getFieldError('confirm_password') && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {getFieldError('confirm_password')}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="qw-glass-btn-primary w-full mt-2 py-2.5 px-4 rounded-xl font-medium text-sm flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {submitting ? (
                  <BeatLoader color="#ffffff" size={8} />
                ) : (
                  <>
                    <span>{isStaff ? 'Create Staff Account' : 'Create Citizen Account'}</span>
                    <FiArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-300">
              Already have an account?{' '}
              <Link
                to="/login"
                className="font-semibold text-indigo-600 dark:text-indigo-300 hover:underline"
              >
                Sign in
              </Link>
            </p>
          </GlassTiltCard>
        </motion.div>
      </div>
    </div>
  );
}
