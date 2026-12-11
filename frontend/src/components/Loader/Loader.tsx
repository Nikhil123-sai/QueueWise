import { PulseLoader } from 'react-spinners';

export function PageLoader({ message = 'Loading QueueWise...' }: { message?: string }) {
  return (
    <div
      className="min-h-[50vh] flex flex-col items-center justify-center gap-4 px-4"
      role="status"
      aria-live="polite"
    >
      <PulseLoader color="#4F46E5" size={11} margin={4} />
      <p className="text-sm font-medium text-slate-600 dark:text-slate-400">{message}</p>
    </div>
  );
}

export function ServiceCardSkeleton() {
  return (
    <div className="qw-glass-panel rounded-2xl overflow-hidden animate-pulse">
      <div className="p-5 space-y-3">
        <div className="h-3 w-2/3 bg-slate-300/60 dark:bg-white/15 rounded" />
        <div className="h-5 w-4/5 bg-slate-300/60 dark:bg-white/15 rounded" />
        <div className="h-4 w-full bg-slate-300/50 dark:bg-white/10 rounded" />
        <div className="pt-3 flex items-center justify-between border-t border-slate-200/60 dark:border-white/15">
          <div className="h-5 w-16 bg-slate-300/60 dark:bg-white/15 rounded" />
          <div className="h-9 w-28 bg-slate-300/60 dark:bg-white/15 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-14 qw-glass-panel rounded-xl px-4 flex items-center justify-between gap-4"
        >
          <div className="h-4 w-24 bg-slate-300/60 dark:bg-white/15 rounded" />
          <div className="h-4 w-48 bg-slate-300/60 dark:bg-white/15 rounded" />
          <div className="h-4 w-20 bg-slate-300/60 dark:bg-white/15 rounded" />
          <div className="h-7 w-24 bg-slate-300/60 dark:bg-white/15 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 7 }).map((_, i) => (
          <div
            key={i}
            className="h-28 qw-glass-panel rounded-2xl p-5"
          >
            <div className="h-3 w-24 bg-slate-300/60 dark:bg-white/15 rounded mb-4" />
            <div className="h-7 w-20 bg-slate-300/60 dark:bg-white/15 rounded" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="h-80 qw-glass-panel rounded-2xl" />
        <div className="h-80 qw-glass-panel rounded-2xl" />
      </div>
    </div>
  );
}
