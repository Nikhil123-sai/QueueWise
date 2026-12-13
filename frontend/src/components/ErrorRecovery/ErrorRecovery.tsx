import { FiRefreshCw, FiWifiOff } from 'react-icons/fi';

interface ErrorRecoveryProps {
  title?: string;
  message: string;
  onRetry: () => void;
  retrying?: boolean;
}

export function ErrorRecovery({
  title = 'Service temporarily unavailable',
  message,
  onRetry,
  retrying = false,
}: ErrorRecoveryProps) {
  return (
    <div
      className="qw-glass-panel rounded-2xl p-8 text-center max-w-lg mx-auto my-8"
      role="alert"
    >
      <div className="w-12 h-12 rounded-2xl bg-red-500/15 text-red-600 dark:text-red-300 border border-red-400/30 flex items-center justify-center mx-auto mb-4">
        <FiWifiOff className="w-6 h-6" />
      </div>
      <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        disabled={retrying}
        className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium qw-glass-btn-primary rounded-xl disabled:opacity-60"
      >
        <FiRefreshCw className={`w-4 h-4 ${retrying ? 'animate-spin' : ''}`} />
        <span>{retrying ? 'Retrying...' : 'Retry Connection'}</span>
      </button>
    </div>
  );
}
