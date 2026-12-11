import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  FiCalendar,
  FiChevronDown,
  FiGrid,
  FiLogOut,
  FiMenu,
  FiMoon,
  FiSun,
  FiUser,
  FiX,
} from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { getVisibleNavItems, isAuthRoute } from '../../utils/routes';

import {Alerts} from '../../workspace/common';
export function Navbar() {
  const { user, isAuthenticated, isStaffMember, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setDropdownOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleLogout = async () => {
    navigate('/services', { replace: true });
    await logout();
    toast.success('Signed out of QueueWise');
  };

  const onAuthRoute = isAuthRoute(location.pathname);
  const isLoginRoute = location.pathname.replace(/\/+$/, '') === '/login';
  const isRegisterRoute = location.pathname.replace(/\/+$/, '') === '/register';

  const navItems = getVisibleNavItems({
    pathname: location.pathname,
    isAuthenticated,
    isStaffMember,
  });

  if(isAuthenticated && !onAuthRoute){
    navItems.splice(0,1);
    navItems.push({label:'My desk',to:'/desk',matchPath:'/desk'})
    if(user?.is_superuser)navItems.push({label:'Admin',to:'/super',matchPath:'/super'})
    if(isStaffMember)navItems.push({label:'Operations',to:'/operations',matchPath:'/operations'})
  }
  const isActiveItem = (item: { label: string; to: string; matchPath: string | null }) => {
    if (item.label === 'Home') {
      return location.pathname === '/services' && location.hash === '#hero';
    }
    if (item.matchPath === '/services') {
      return (
        (location.pathname === '/services' && location.hash !== '#hero') ||
        location.pathname.startsWith('/services/')
      );
    }
    if (item.matchPath === '/bookings') {
      return location.pathname.startsWith('/bookings');
    }
    if (item.matchPath === '/counter') {
      return location.pathname.startsWith('/counter');
    }
    return item.matchPath === location.pathname;
  };

  return (
    <header className="sticky top-0 z-40 h-16 qw-glass-header transition-colors duration-300">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sm:gap-6">
        {/* Brand */}
        <Link
          to={onAuthRoute ? '/login' : '/services'}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 group focus-visible:outline-2 focus-visible:outline-indigo-600 rounded-xl"
        >
          <span className="w-8 h-8 rounded-xl qw-glass-btn-primary flex items-center justify-center font-display font-bold text-base">
            Q
          </span>
          <span className="font-display font-bold text-lg tracking-tight text-slate-900 dark:text-white">
            QueueWise
          </span>
        </Link>

        {/* Desktop 3D Glass Capsule Nav (omitted on /login and /register) */}
        {navItems.length > 0 && (
          <nav
            className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 qw-glass-pill-bar"
            aria-label="Primary navigation"
          >
            {navItems.map((item) => {
              const active = isActiveItem(item);
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  className={`qw-glass-pill-item relative px-4 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 ${
                    active
                      ? 'active font-semibold'
                      : 'text-slate-700 dark:text-slate-100'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}

        <Alerts/>
        {/* Desktop Right Actions */}
        <div className="hidden xl:flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="qw-glass-btn-secondary inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full whitespace-nowrap"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={theme}
                initial={{ rotate: -65, scale: 0.65, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: 65, scale: 0.65, opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="inline-flex items-center justify-center"
              >
                {theme === 'dark' ? (
                  <FiMoon className="w-4 h-4 text-sky-300" />
                ) : (
                  <FiSun className="w-4 h-4 text-amber-500" />
                )}
              </motion.span>
            </AnimatePresence>
            <span className="hidden lg:inline text-xs font-semibold">
              {theme === 'dark' ? 'Dark' : 'Light'}
            </span>
          </button>

          {isAuthenticated && user ? (
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setDropdownOpen((o) => !o)}
                aria-expanded={dropdownOpen}
                aria-haspopup="menu"
                className="qw-glass-btn-secondary flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-full whitespace-nowrap"
              >
                <span className="w-6 h-6 rounded-full qw-glass-btn-primary text-xs font-semibold flex items-center justify-center">
                  {user.username.charAt(0).toUpperCase()}
                </span>
                <span className="text-sm font-medium text-slate-800 dark:text-slate-100 max-w-[120px] truncate">
                  {user.username}
                </span>
                <FiChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform ${
                    dropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {dropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.14 }}
                    role="menu"
                    className="absolute right-0 mt-2 w-56 qw-glass-panel rounded-2xl py-1.5 z-50"
                  >
                    <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {user.username}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {user?.is_superuser ? 'Super administrator' : isStaffMember ? 'Staff Counter Officer' : 'Citizen Account'}
                      </p>
                    </div>

                    <Link
                      to="/profile"
                      role="menuitem"
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      <FiUser className="w-4 h-4 text-slate-400" />
                      <span>My Profile</span>
                    </Link>

                    <Link
                      to="/bookings"
                      role="menuitem"
                      className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      <FiCalendar className="w-4 h-4 text-slate-400" />
                      <span>My Bookings</span>
                    </Link>

                    {isStaffMember && (
                      <Link
                        to="/counter"
                        role="menuitem"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                      >
                        <FiGrid className="w-4 h-4 text-slate-400" />
                        <span>Counter Dashboard</span>
                      </Link>
                    )}

                    <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                    >
                      <FiLogOut className="w-4 h-4" />
                      <span>Logout</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <Link
                to="/login"
                className={`${
                  isLoginRoute ? 'qw-glass-btn-primary' : 'qw-glass-btn-secondary'
                } px-4 py-2 text-sm font-medium rounded-full whitespace-nowrap shrink-0`}
              >
                Login
              </Link>
              <Link
                to="/register"
                className={`${
                  isRegisterRoute ? 'qw-glass-btn-primary' : 'qw-glass-btn-secondary'
                } px-4 py-2 text-sm font-medium rounded-full whitespace-nowrap shrink-0`}
              >
                Register
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Controls */}
        <div className="flex xl:hidden items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="qw-glass-btn-secondary p-2.5 rounded-full"
          >
            {theme === 'dark' ? <FiMoon className="w-4 h-4 text-sky-300" /> : <FiSun className="w-4 h-4 text-amber-500" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="qw-glass-btn-secondary p-2.5 rounded-full"
          >
            {mobileOpen ? <FiX className="w-5 h-5" /> : <FiMenu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            className="xl:hidden overflow-hidden bg-white/95 dark:bg-[#141f3f]/95 backdrop-blur-xl border-b border-white/80 dark:border-white/20 shadow-xl"
          >
            <div className="px-4 py-4 space-y-2">
              {navItems.map((item) => (
                <NavLink
                  key={item.label}
                  to={item.to}
                  className={`qw-glass-pill-item block px-4 py-2.5 text-sm font-medium ${
                    isActiveItem(item)
                      ? 'active font-semibold'
                      : 'text-slate-700 dark:text-slate-100'
                  }`}
                >
                  {item.label}
                </NavLink>
              ))}

              <div
                className={`${
                  navItems.length > 0 ? 'pt-2 border-t border-slate-100 dark:border-slate-800' : ''
                } space-y-2`}
              >
                {isAuthenticated && user ? (
                  <>
                    <Link
                      to="/profile"
                      className="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900"
                    >
                      <span>Profile ({user.username})</span>
                      <span className="text-xs text-slate-500">
                        {user?.is_superuser ? 'Super administrator' : isStaffMember ? 'Staff' : 'Citizen'}
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      Logout
                    </button>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <Link
                      to="/login"
                      className={`${
                        isLoginRoute ? 'qw-glass-btn-primary' : 'qw-glass-btn-secondary'
                      } text-center px-4 py-2.5 rounded-full text-sm font-medium`}
                    >
                      Login
                    </Link>
                    <Link
                      to="/register"
                      className={`${
                        isRegisterRoute ? 'qw-glass-btn-primary' : 'qw-glass-btn-secondary'
                      } text-center px-4 py-2.5 rounded-full text-sm font-medium`}
                    >
                      Register
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
