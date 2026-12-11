import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiArrowRight, FiClock, FiStar, FiUsers } from 'react-icons/fi';
import { ServiceItem } from '../../types';
import { formatDuration, formatINR, formatRating } from '../../utils/format';

interface ServiceCardProps {
  service: ServiceItem;
  index?: number;
}

export function ServiceCard({ service, index = 0 }: ServiceCardProps) {
  const location = useLocation();

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.22, delay: Math.min(index * 0.025, 0.2), ease: [0.16, 1, 0.3, 1] }}
      className="group flex flex-col qw-glass-card rounded-2xl overflow-hidden group-hover:border-indigo-300/80 dark:group-hover:border-white/70"
    >
      <div className="flex-1 p-5 flex flex-col">
        {/* Clean unboxed metadata row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center flex-wrap gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-teal-700 dark:text-teal-400">{service.category}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[160px]">{service.department}</span>
            <span aria-hidden="true">·</span>
            <span>{service.service_mode}</span>
          </div>
          {service.is_priority && (
            <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800 text-[11px] font-semibold whitespace-nowrap shrink-0">
              Priority
            </span>
          )}
        </div>

        <h3 className="mt-2.5 text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
          {service.name}
        </h3>

        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed flex-1">
          {service.description}
        </p>

        {/* Operational metrics */}
        <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-white/15 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 tabular-nums">
          <span className="inline-flex items-center gap-1 font-medium text-slate-800 dark:text-slate-100">
            <FiStar className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
            {formatRating(service.rating)}
          </span>
          <span className="inline-flex items-center gap-1">
            <FiClock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300" />
            {formatDuration(service.duration_minutes)}
          </span>
          <span className="inline-flex items-center gap-1">
            <FiUsers className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300" />
            {service.capacity_per_slot} / slot
          </span>
        </div>

        {/* Footer price & actions */}
        <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-white/15 flex items-center justify-between gap-3">
          <div>
            <span className="block text-[11px] text-slate-500 dark:text-slate-300">Service Fee</span>
            <span className="font-mono font-semibold text-base text-slate-900 dark:text-white tabular-nums">
              {formatINR(service.fee)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={`/services/${service.id}`}
              state={{ fromSearch: location.search }}
              className="qw-glass-btn-secondary px-3 py-2 text-xs font-medium rounded-xl whitespace-nowrap"
            >
              View Details
            </Link>
            <Link
              to={`/services/${service.id}/book`}
              state={{ service, fromSearch: location.search }}
              className="qw-glass-btn-primary inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-xl whitespace-nowrap"
            >
              <span>Book</span>
              <FiArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
