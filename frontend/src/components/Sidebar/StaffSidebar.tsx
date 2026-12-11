import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  FiBarChart2,
  FiChevronLeft,
  FiChevronRight,
  FiLayers,
  FiList,
  FiLogOut,
  FiMenu,
  FiPlusSquare,
  FiUser,
  FiX,
} from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';

export function StaffSidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    navigate('/services', { replace: true });
    await logout();
    toast.success('Signed out of QueueWise');
  };

  const links = [
    { label: 'Operations', to: '/operations', end: true, icon: FiLayers },
    { label: 'Overview', to: '/counter', end: true, icon: FiBarChart2 },
    { label: 'Live Queue', to: '/counter/queue', end: false, icon: FiList },
    { label: 'My Services', to: '/counter/services', end: true, icon: FiLayers },
    { label: 'Add Service', to: '/counter/services/new', end: true, icon: FiPlusSquare },
    { label: 'Profile', to: '/profile', end: true, icon: FiUser },
  ];

  const renderLinks = (isCollapsed: boolean) => (
    <div className="flex flex-col h-full justify-between">
      <div>
        <div className="px-3 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          {!isCollapsed && (
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Staff Workspace
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {user?.counter_name || 'Counter Console'}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {isCollapsed ? (
              <FiChevronRight className="w-4 h-4" />
            ) : (
              <FiChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav className="p-3 space-y-1" aria-label="Staff dashboard navigation">
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `qw-glass-pill-item flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium whitespace-nowrap ${
                    isActive
                      ? 'active font-semibold'
                      : 'text-slate-700 dark:text-slate-200'
                  }`
                }
                title={isCollapsed ? item.label : undefined}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={handleLogout}
          title={isCollapsed ? 'Logout' : undefined}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors whitespace-nowrap"
        >
          <FiLogOut className="w-4 h-4 shrink-0" />
          {!isCollapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile staff drawer bar */}
      <div className="lg:hidden qw-glass-header px-4 py-2.5 flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
          {user?.counter_name || 'Staff Counter Console'}
        </span>
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          aria-label="Toggle staff sidebar"
          className="qw-glass-btn-secondary p-2 rounded-xl"
        >
          {mobileOpen ? <FiX className="w-4 h-4" /> : <FiMenu className="w-4 h-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden qw-glass-sidebar border-b">
          {renderLinks(false)}
        </div>
      )}

      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 qw-glass-sidebar border-r transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderLinks(collapsed)}
      </aside>
    </>
  );
}
