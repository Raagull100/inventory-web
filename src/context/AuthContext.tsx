'use client';

import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ApiError,
  apiRequest,
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
} from '@/lib/api';
import type { AuthUser, LoginResponse, MeResponse } from '@/types/api';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  authError: string | null;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => void;
  retrySession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const sessionEpochRef = useRef(0);
  const mountedRef = useRef(true);

  const clearSession = useCallback(() => {
    sessionEpochRef.current += 1;
    setStoredToken(null);
    setUser(null);
    setAuthError(null);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
      router.replace('/login');
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession, router]);

  const applyHydrationResult = useCallback(async (epoch: number) => {
    const token = getStoredToken();
    if (!token) {
      await Promise.resolve();
      if (mountedRef.current && epoch === sessionEpochRef.current) {
        setAuthError(null);
        setIsLoading(false);
      }
      return;
    }

    try {
      const res = await apiRequest<MeResponse>('/auth/me', {
        skipUnauthorizedHandler: true,
      });
      if (!mountedRef.current || epoch !== sessionEpochRef.current) {
        return;
      }
      setUser(res.user);
      setAuthError(null);
    } catch (err) {
      if (!mountedRef.current || epoch !== sessionEpochRef.current) {
        return;
      }
      if (err instanceof ApiError && err.status === 401) {
        setStoredToken(null);
        setUser(null);
        setAuthError(null);
      } else {
        setAuthError(
          err instanceof ApiError
            ? err.message
            : 'Unable to verify session. Check your connection and retry.'
        );
      }
    } finally {
      if (mountedRef.current && epoch === sessionEpochRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const epoch = ++sessionEpochRef.current;
    void applyHydrationResult(epoch);
  }, [applyHydrationResult]);

  const retrySession = useCallback(async () => {
    const epoch = ++sessionEpochRef.current;
    setIsLoading(true);
    setAuthError(null);
    await applyHydrationResult(epoch);
  }, [applyHydrationResult]);

  const login = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    const res = await apiRequest<LoginResponse>('/auth/login', {
      method: 'POST',
      body: { email, password },
      skipAuth: true,
      skipUnauthorizedHandler: true,
    });
    sessionEpochRef.current += 1;
    setStoredToken(res.token);
    setUser(res.user);
    setAuthError(null);
    setIsLoading(false);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    clearSession();
    router.replace('/login');
  }, [clearSession, router]);

  return (
    <AuthContext.Provider
      value={{ user, isLoading, authError, login, logout, retrySession }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
