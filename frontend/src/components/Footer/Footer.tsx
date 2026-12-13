import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export function Footer() {
  const { isAuthenticated, isStaffMember } = useAuth();

  return (
    <footer className="qw-glass-footer mt-auto transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <Link
            to="/services"
            className="inline-flex items-center gap-2 font-display font-bold text-base text-slate-900 dark:text-slate-100"
          >
            <span className="w-6 h-6 rounded-md bg-indigo-600 text-white text-xs flex items-center justify-center">
              Q
            </span>
            <span>QueueWise</span>
          </Link>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Smart Appointment & Live Queue Management System for public and civic counters.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm text-slate-600 dark:text-slate-400">
          <Link to="/services" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
            Services
          </Link>
          {isAuthenticated ? (
            <>
              <Link to="/bookings" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                My Bookings
              </Link>
              <Link to="/profile" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                Profile
              </Link>
              {isStaffMember && (
                <Link to="/counter" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                  Counter Dashboard
                </Link>
              )}
            </>
          ) : (
            <>
              <Link to="/login" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                Login
              </Link>
              <Link to="/register" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                Register
              </Link>
            </>
          )}
        </div>
      </div>
      <div className="border-t border-slate-100 dark:border-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-500">
          <span>© {new Date().getFullYear()} QueueWise. All rights reserved.</span>
          <span>Scheduled slots · Live queue tracking</span>
        </div>
      </div>
    </footer>
  );
}
