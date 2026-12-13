import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { BeatLoader } from 'react-spinners';
import {
  FiAlertCircle,
  FiArrowRight,
  FiCheckCircle,
  FiCompass,
  FiEye,
  FiEyeOff,
  FiGrid,
  FiLock,
  FiUser,
} from 'react-icons/fi';
import { ApiError } from '../../api';
import { GlassTiltCard } from '../../components/GlassTiltCard/GlassTiltCard';
import { useAuth } from '../../context/AuthContext';

const QUEUE_STAGES = [
  {
    key: 'booked',
    label: 'Booked',
    stepTitle: 'Slot Reserved',
    summary: 'Time window locked with a server-issued queue token.',
    note: 'Citizens pick an available hourly window and receive an official queue token.',
    progress: 25,
  },
  {
    key: 'checked_in',
    label: 'Checked In',
    stepTitle: 'Lobby Check-In',
    summary: 'Verified arrival recorded in counter queue order.',
    note: 'Staff check in arriving visitors so active counter order updates live.',
    progress: 50,
  },
  {
    key: 'serving',
    label: 'Serving',
    stepTitle: 'At Counter Desk',
    summary: 'Active token called forward for service processing.',
    note: 'One active token per counter keeps wait times transparent for everyone ahead.',
    progress: 78,
  },
  {
    key: 'served',
    label: 'Served',
    stepTitle: 'Completed',
    summary: 'Appointment finalized and archived in history.',
    note: 'Completed visits update counter analytics and clear the queue for the next token.',
    progress: 100,
  },
] as const;

const ROLE_WORKSPACES = {
  citizen: {
    eyebrow: 'Citizen Portal',
    headline: 'Skip the waiting room with scheduled counter appointments.',
    summary:
      'Browse published services, pick an open time window, and follow your live token from reservation to completion.',
    highlights: [
      { title: 'Priority Desks', desc: 'Unlock authenticated express services once signed in.' },
      { title: 'Self-Service Control', desc: 'Inspect slot seats or cancel eligible bookings anytime.' },
    ],
  },
  staff: {
    eyebrow: 'Counter Staff Console',
    headline: 'Publish department services and dispatch live queues cleanly.',
    summary:
      'Configure fees, slot durations, and capacities for your department, then step citizens through active counter stages.',
    highlights: [
      { title: 'Sequential Calling', desc: 'Check in, call forward, serve, or mark no-shows cleanly.' },
      { title: 'Service Publishing', desc: 'Create and update public or priority services in real time.' },
    ],
  },
} as const;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [touched, setTouched] = useState<{ username?: boolean; password?: boolean }>({});

  const [previewRole, setPreviewRole] = useState<'citizen' | 'staff'>('citizen');
  const [stageIndex, setStageIndex] = useState(0);

  const usernameInvalid = touched.username && !username.trim();
  const passwordInvalid = touched.password && !password;
  const activeStage = QUEUE_STAGES[stageIndex];
  const activeRole = ROLE_WORKSPACES[previewRole];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ username: true, password: true });
    setErrorMsg('');

    if (!username.trim() || !password) {
      setErrorMsg('Please enter both your username and password.');
      return;
    }

    setSubmitting(true);
    try {
      const profile = await login(username.trim(), password);
      toast.success(`Welcome back, ${profile.username}`);
      if (from && !from.startsWith('/login') && !from.startsWith('/register')) {
        navigate(from, { replace: true });
      } else if (profile.is_superuser) {
        navigate('/super', {replace:true});
      } else if (profile.is_staff_member) {
        navigate('/counter', { replace: true });
      } else {
        navigate('/services', { replace: true });
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.detail
          : 'Unable to sign in. Please check your credentials and try again.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] grid grid-cols-1 lg:grid-cols-2 qw-app-canvas">
      {/* Left Interactive 3D Glass Workspace Guide */}
      <div className="hidden lg:flex relative overflow-hidden border-r border-white/60 dark:border-white/15 p-10 xl:p-12 flex-col justify-center gap-6 text-slate-900 dark:text-white transition-colors duration-300">
        <GlassTiltCard maxTilt={3.5} className="qw-glass-panel rounded-3xl p-8 max-w-xl w-full">
          <div className="inline-flex items-center gap-1 p-1 rounded-full qw-glass-subpanel mb-6">
            <button
              type="button"
              onClick={() => setPreviewRole('citizen')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                previewRole === 'citizen'
                  ? 'qw-glass-btn-primary'
                  : 'text-slate-700 dark:text-slate-200 hover:text-indigo-700 dark:hover:text-white'
              }`}
            >
              <FiUser className="w-3.5 h-3.5" />
              <span>Citizen Portal</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewRole('staff')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                previewRole === 'staff'
                  ? 'qw-glass-btn-primary'
                  : 'text-slate-700 dark:text-slate-200 hover:text-indigo-700 dark:hover:text-white'
              }`}
            >
              <FiGrid className="w-3.5 h-3.5" />
              <span>Staff Console</span>
            </button>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={previewRole}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              <span className="text-xs font-semibold text-teal-700 dark:text-teal-300">
                {activeRole.eyebrow}
              </span>
              <h1 className="mt-2.5 font-display text-3xl xl:text-4xl font-bold tracking-tight leading-tight text-balance">
                {activeRole.headline}
              </h1>
              <p className="mt-3 text-slate-600 dark:text-slate-200 text-sm xl:text-base leading-relaxed">
                {activeRole.summary}
              </p>

              <div className="mt-6 grid grid-cols-2 gap-3">
                {activeRole.highlights.map((item) => (
                  <div key={item.title} className="qw-glass-subpanel rounded-2xl p-4">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </GlassTiltCard>

        {/* Interactive Queue Stage Guide */}
        <GlassTiltCard maxTilt={3} className="qw-glass-panel rounded-3xl p-6 max-w-xl w-full">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl qw-glass-btn-primary flex items-center justify-center">
                <FiCompass className="w-4 h-4" />
              </span>
              <div>
                <p className="text-xs font-semibold text-teal-700 dark:text-teal-300">
                  Appointment Lifecycle Guide
                </p>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {activeStage.stepTitle} — {activeStage.summary}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setStageIndex((prev) => (prev + 1) % QUEUE_STAGES.length)}
              className="qw-glass-btn-secondary px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Next Step →
            </button>
          </div>

          <div className="h-2 rounded-full qw-glass-subpanel overflow-hidden mb-3">
            <motion.div
              animate={{ width: `${activeStage.progress}%` }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-teal-400"
            />
          </div>

          <div className="grid grid-cols-4 gap-2">
            {QUEUE_STAGES.map((stage, idx) => {
              const selected = idx === stageIndex;
              return (
                <button
                  key={stage.key}
                  type="button"
                  onClick={() => setStageIndex(idx)}
                  className={`px-2.5 py-2 rounded-xl text-xs font-semibold transition-all text-center ${
                    selected
                      ? 'qw-glass-btn-primary'
                      : 'qw-glass-subpanel text-slate-700 dark:text-slate-200 hover:border-indigo-400/60'
                  }`}
                >
                  {stage.label}
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.p
              key={activeStage.key}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="mt-3 text-xs text-slate-600 dark:text-slate-200 flex items-center gap-2"
            >
              <FiCheckCircle className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
              <span>{activeStage.note}</span>
            </motion.p>
          </AnimatePresence>
        </GlassTiltCard>
      </div>

      {/* Right Interactive 3D Glass Auth Form */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md"
        >
          <GlassTiltCard maxTilt={2.5} className="w-full qw-glass-panel rounded-3xl p-7 sm:p-8">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl qw-glass-subpanel mb-6">
              <span className="qw-glass-btn-primary py-2 px-3 rounded-xl text-xs font-semibold text-center">
                Sign In
              </span>
              <Link
                to="/register"
                className="py-2 px-3 rounded-xl text-xs font-semibold text-center text-slate-700 dark:text-slate-200 hover:bg-white/50 dark:hover:bg-white/10 transition-colors"
              >
                Create Account
              </Link>
            </div>

            <div className="mb-6">
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
                Sign in to QueueWise
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                Sign in with your Citizen or Staff Counter Officer credentials.
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-xl bg-red-50/90 dark:bg-red-950/60 border border-red-200 dark:border-red-900 flex items-start gap-2.5 text-sm text-red-700 dark:text-red-300"
              >
                <FiAlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="login-username"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Username
                </label>
                <div className="relative">
                  <FiUser className="w-4 h-4 text-slate-500 dark:text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                  <input
                    id="login-username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    onBlur={() => setTouched((t) => ({ ...t, username: true }))}
                    placeholder="Enter your username"
                    className={`qw-glass-input w-full pl-10 pr-4 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 transition-colors ${
                      usernameInvalid
                        ? 'border-red-400 focus:ring-red-500/20'
                        : 'focus:border-indigo-400 focus:ring-indigo-500/20'
                    }`}
                  />
                </div>
                {usernameInvalid && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    Username is required.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <FiLock className="w-4 h-4 text-slate-500 dark:text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                    placeholder="Enter your password"
                    className={`qw-glass-input w-full pl-10 pr-11 py-2.5 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 transition-colors ${
                      passwordInvalid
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
                {passwordInvalid && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    Password is required.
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
                    <span>Sign In</span>
                    <FiArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-200/70 dark:border-white/15 flex items-center justify-between gap-3 text-sm">
              <span className="text-slate-600 dark:text-slate-300">Need an account?</span>
              <Link
                to="/register"
                className="qw-glass-btn-secondary px-3.5 py-2 rounded-xl text-xs font-semibold text-indigo-700 dark:text-sky-200"
              >
                Create Citizen or Staff Account →
              </Link>
            </div>
          </GlassTiltCard>
        </motion.div>
      </div>
    </div>
  );
}
