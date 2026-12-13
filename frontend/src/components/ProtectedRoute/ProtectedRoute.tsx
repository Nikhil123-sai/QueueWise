import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { PageLoader } from '../Loader/Loader';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireStaff?: boolean;
  requireSuper?: boolean;
}

export function ProtectedRoute({
  children,
  requireStaff = false,
  requireSuper = false,
}: ProtectedRouteProps) {
  const { loading, isAuthenticated, isStaffMember, user } = useAuth();
  const location = useLocation();

  // Always wait for profile resolution before evaluating permissions
  if (loading) {
    return <PageLoader message="Verifying account permissions..." />;
  }

  if (!isAuthenticated) {
    if (typeof window !== 'undefined' && window.location.pathname !== location.pathname) {
      return null;
    }
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }

  if (requireSuper && !user?.is_superuser) {
    return <Navigate to="/services" replace />;
  }

  if (requireStaff && !isStaffMember) {
    if (typeof window !== 'undefined' && window.location.pathname !== location.pathname) {
      return null;
    }
    return <Navigate to="/services" replace />;
  }

  return <>{children}</>;
}
