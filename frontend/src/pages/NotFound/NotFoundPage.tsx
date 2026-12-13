import { Link } from 'react-router-dom';
import { FiArrowLeft, FiCompass } from 'react-icons/fi';

export function NotFoundPage() {
  return (
    <div className="min-h-[65vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full qw-glass-panel rounded-3xl p-8 text-center">
        <div className="w-12 h-12 rounded-2xl qw-glass-subpanel text-indigo-600 dark:text-sky-300 flex items-center justify-center mx-auto mb-4">
          <FiCompass className="w-6 h-6" />
        </div>
        <p className="font-mono text-xs font-semibold text-indigo-600 dark:text-sky-300">
          404
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          The page or service route you requested does not exist or has been moved.
        </p>
        <Link
          to="/services"
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl qw-glass-btn-primary text-sm font-medium"
        >
          <FiArrowLeft className="w-4 h-4" />
          <span>Back to Services</span>
        </Link>
      </div>
    </div>
  );
}
