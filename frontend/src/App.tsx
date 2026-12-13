import React from 'react';
const Desk=React.lazy(()=>import('./workspace/Desk'));
const Operations=React.lazy(()=>import('./workspace/Operations'));
const Super=React.lazy(()=>import('./workspace/Super'));
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Toaster } from 'react-hot-toast';
import { BackToTop } from './components/BackToTop/BackToTop';
import { Footer } from './components/Footer/Footer';
import { Navbar } from './components/Navbar/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { BookingPage } from './pages/Booking/BookingPage';
import { BookingDetailsPage } from './pages/BookingDetails/BookingDetailsPage';
import { CounterDashboardPage } from './pages/CounterDashboard/CounterDashboardPage';
import { CounterQueuePage } from './pages/CounterQueue/CounterQueuePage';
import { CounterServicesPage } from './pages/CounterServices/CounterServicesPage';
import { LoginPage } from './pages/Login/LoginPage';
import { MyBookingsPage } from './pages/MyBookings/MyBookingsPage';
import { NotFoundPage } from './pages/NotFound/NotFoundPage';
import { ProfilePage } from './pages/Profile/ProfilePage';
import { RegisterPage } from './pages/Register/RegisterPage';
import { ServiceDetailsPage } from './pages/ServiceDetails/ServiceDetailsPage';
import { ServiceFormPage } from './pages/ServiceForm/ServiceFormPage';
import { ServicesPage } from './pages/Services/ServicesPage';
import { shouldShowFooter } from './utils/routes';

function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

function ThemeTransitionVeil() {
  const { theme, transitionCount } = useTheme();
  if (transitionCount === 0) return null;

  return (
    <AnimatePresence>
      <motion.div
        key={transitionCount}
        aria-hidden="true"
        initial={{ opacity: 0.42, scale: 0.96 }}
        animate={{ opacity: 0, scale: 1.04 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
        className={`fixed inset-0 z-50 pointer-events-none ${
          theme === 'light'
            ? 'bg-gradient-to-br from-indigo-100/70 via-white/80 to-teal-100/60'
            : 'bg-gradient-to-br from-slate-950/80 via-indigo-950/60 to-slate-900/70'
        }`}
      />
    </AnimatePresence>
  );
}

function AnimatedRoutes() {
  const location = useLocation();
  const showFooter = shouldShowFooter(location.pathname);
  const isStaffArea = ['/counter', '/operations', '/super'].some(
    (path) => location.pathname === path || location.pathname.startsWith(`${path}/`),
  );

  return (
    <div className={`min-h-screen flex flex-col qw-app-canvas relative overflow-x-clip text-slate-900 dark:text-slate-100 transition-colors duration-300 ${isStaffArea ? "qw-staff-area" : "qw-customer-area"}`}>
      {/* Ambient 3D Glass Refraction Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-24 -left-24 w-96 h-96 rounded-full bg-indigo-400/25 dark:bg-indigo-500/20 blur-3xl qw-ambient-orb"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-24 -right-24 w-[28rem] h-[28rem] rounded-full bg-teal-400/25 dark:bg-sky-500/20 blur-3xl qw-ambient-orb-delayed"
      />

      <ThemeTransitionVeil />
      <Navbar />
      <main className="flex-1 relative z-10">
        <AnimatePresence mode="wait">
          <Routes location={location} key={location.pathname}>
            <Route path="/desk" element={<ProtectedRoute><Desk/></ProtectedRoute>}/>
            <Route path="/operations" element={<ProtectedRoute requireStaff><Operations/></ProtectedRoute>}/>
            <Route path="/super" element={<ProtectedRoute requireSuper><Super/></ProtectedRoute>}/>
            <Route path="/" element={<Navigate to="/services" replace />} />
            <Route
              path="/login"
              element={
                <PageTransition>
                  <LoginPage />
                </PageTransition>
              }
            />
            <Route
              path="/register"
              element={
                <PageTransition>
                  <RegisterPage />
                </PageTransition>
              }
            />
            <Route
              path="/services"
              element={
                <PageTransition>
                  <ServicesPage />
                </PageTransition>
              }
            />
            <Route
              path="/services/:id"
              element={
                <PageTransition>
                  <ServiceDetailsPage />
                </PageTransition>
              }
            />
            <Route
              path="/services/:id/book"
              element={
                <ProtectedRoute>
                  <PageTransition>
                    <BookingPage />
                  </PageTransition>
                </ProtectedRoute>
              }
            />
            <Route
              path="/bookings"
              element={
                <ProtectedRoute>
                  <PageTransition>
                    <MyBookingsPage />
                  </PageTransition>
                </ProtectedRoute>
              }
            />
            <Route
              path="/bookings/:id"
              element={
                <ProtectedRoute>
                  <PageTransition>
                    <BookingDetailsPage />
                  </PageTransition>
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <PageTransition>
                    <ProfilePage />
                  </PageTransition>
                </ProtectedRoute>
              }
            />
            <Route
              path="/counter"
              element={
                <ProtectedRoute requireStaff>
                  <PageTransition>
                    <CounterDashboardPage />
                  </PageTransition>
                </ProtectedRoute>
              }
            />
            <Route
              path="/counter/queue"
              element={
                <ProtectedRoute requireStaff>
                  <PageTransition>
                    <CounterQueuePage />
                  </PageTransition>
                </ProtectedRoute>
              }
            />
            <Route
              path="/counter/services"
              element={
                <ProtectedRoute requireStaff>
                  <PageTransition>
                    <CounterServicesPage />
                  </PageTransition>
                </ProtectedRoute>
              }
            />
            <Route
              path="/counter/services/new"
              element={
                <ProtectedRoute requireStaff>
                  <PageTransition>
                    <ServiceFormPage />
                  </PageTransition>
                </ProtectedRoute>
              }
            />
            <Route
              path="/counter/services/:id/edit"
              element={
                <ProtectedRoute requireStaff>
                  <PageTransition>
                    <ServiceFormPage />
                  </PageTransition>
                </ProtectedRoute>
              }
            />
            <Route
              path="/not-found"
              element={
                <PageTransition>
                  <NotFoundPage />
                </PageTransition>
              }
            />
            <Route
              path="*"
              element={
                <PageTransition>
                  <NotFoundPage />
                </PageTransition>
              }
            />
          </Routes>
        </AnimatePresence>
      </main>
      {showFooter && !isStaffArea && <Footer />}
      <BackToTop />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <React.Suspense fallback={<div className="p-10 text-center">Loading QueueWise…</div>}><AnimatedRoutes /></React.Suspense>
            <Toaster
              position="top-right"
              containerStyle={{ top: 76, right: 16 }}
              toastOptions={{
                duration: 3600,
                className:
                  '!bg-white/85 dark:!bg-[#162244]/85 !backdrop-blur-xl !text-slate-900 dark:!text-white !border !border-white/80 dark:!border-white/30 !rounded-2xl !text-sm !shadow-xl',
              }}
            />
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
