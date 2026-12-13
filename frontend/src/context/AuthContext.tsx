import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiFetch,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  saveTokens,
} from '../api';
import { UserProfile } from '../types';

interface RegisterPayload {
  username: string;
  email: string;
  password: string;
  confirm_password: string;
  role?: 'citizen' | 'staff';
  is_staff_member?: boolean;
  department?: string;
  counter_name?: string;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  isAuthenticated: boolean;
  isStaffMember: boolean;
  login: (username: string, password: string) => Promise<UserProfile>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    const token = getAccessToken();
    const refresh = getRefreshToken();
    if (!token && !refresh) {
      setUser(null);
      return null;
    }

    try {
      const profile = await apiFetch<UserProfile>('/api/auth/profile/');
      setUser(profile);
      return profile;
    } catch {
      clearTokens();
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      await refreshProfile();
      if (mounted) setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [refreshProfile]);

  const login = useCallback(async (username: string, password: string): Promise<UserProfile> => {
    const tokens = await apiFetch<{ access: string; refresh?: string }>('/api/auth/login/', {
      method: 'POST',
      body: { username, password },
      skipAuth: true,
    });
    clearTokens();
    saveTokens(tokens.access, tokens.refresh);
    // Always fetch profile from backend instead of decoding JWT
    try {
      const profile = await apiFetch<UserProfile>('/api/auth/profile/');
      setUser(profile);
      return profile;
    } catch (error) {
      clearTokens();
      setUser(null);
      throw error;
    }
  }, []);

  const register = useCallback(async (payload: RegisterPayload): Promise<void> => {
    // Registration must NOT auto-authenticate; caller redirects to /login
    await apiFetch('/api/auth/register/', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    const refresh = getRefreshToken();
    try {
      if (refresh) {
        await apiFetch('/api/auth/logout/', {
          method: 'POST',
          body: { refresh },
        });
      }
    } catch {
      // Clear this tab’s tokens even if server session already expired
    } finally {
      clearTokens();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isStaffMember: Boolean(user?.is_staff_member),
        login,
        register,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
