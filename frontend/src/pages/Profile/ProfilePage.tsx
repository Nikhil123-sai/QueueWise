import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { FiBriefcase, FiLogOut, FiMail, FiShield, FiUser } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';

export function ProfilePage() {
  const { user, isStaffMember, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    navigate('/services', { replace: true });
    await logout();
    toast.success('Signed out of QueueWise');
  };

  if (!user) return null;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="qw-glass-panel rounded-3xl overflow-hidden"
      >
        <div className="p-6 sm:p-8 border-b border-slate-200/70 dark:border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl qw-glass-btn-primary font-display font-bold text-2xl flex items-center justify-center shrink-0">
              {user.username.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {user.username}
              </h1>
              <p className="text-sm text-teal-700 dark:text-teal-300 font-medium mt-0.5">
                {user.is_superuser?'Super administrator':isStaffMember ? 'Staff Counter Officer · '+user.branch : user.staff_request?'Staff access · '+user.staff_request:'Registered Citizen'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-300/60 dark:border-red-400/30 bg-red-500/12 hover:bg-red-500/20 text-red-700 dark:text-red-300 text-sm font-medium transition-colors self-start sm:self-auto"
          >
            <FiLogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Account Information
          </h2>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl qw-glass-subpanel">
              <dt className="text-xs text-slate-500 dark:text-slate-300 inline-flex items-center gap-1.5">
                <FiUser className="w-3.5 h-3.5" /> Username
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {user.username}
              </dd>
            </div>

            <div className="p-4 rounded-xl qw-glass-subpanel">
              <dt className="text-xs text-slate-500 dark:text-slate-300 inline-flex items-center gap-1.5">
                <FiMail className="w-3.5 h-3.5" /> Email
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {user.email || 'Not provided'}
              </dd>
            </div>

            <div className="p-4 rounded-xl qw-glass-subpanel">
              <dt className="text-xs text-slate-500 dark:text-slate-300 inline-flex items-center gap-1.5">
                <FiShield className="w-3.5 h-3.5" /> Account Role
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                {user.is_superuser?'Super administrator':isStaffMember ? 'Counter officer' : 'Citizen'}
              </dd>
            </div>

            {isStaffMember && (
              <div className="p-4 rounded-xl qw-glass-subpanel">
                <dt className="text-xs text-slate-500 dark:text-slate-300 inline-flex items-center gap-1.5">
                  <FiBriefcase className="w-3.5 h-3.5" /> Assigned Counter
                </dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                  {user.counter_name || 'Main Counter'}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </motion.div>
    </div>
  );
}
