'use client';

import { useRouter } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Dispatch, SetStateAction } from 'react';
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

let inFlightMe: { token: string; promise: Promise<MeResponse> } | null = null;

function fetchMeDeduplicated(token: string): Promise<MeResponse> {
  if (inFlightMe?.token === token) {
    return inFlightMe.promise;
  }
  const promise = apiRequest<MeResponse>('/auth/me', {
    skipUnauthorizedHandler: true,
  }).finally(() => {
    if (inFlightMe?.promise === promise) {
      inFlightMe = null;
    }
  });
  inFlightMe = { token, promise };
  return promise;
}

function isCurrentHydration(epoch: number, currentEpoch: number, isMounted: boolean): boolean {
  return isMounted && epoch === currentEpoch;
}

function handleHydrationFailure(
  err: unknown,
  setUser: Dispatch<SetStateAction<AuthUser | null>>,
  setAuthError: Dispatch<SetStateAction<string | null>>
): void {
  if (err instanceof ApiError && err.status === 401) {
    setStoredToken(null);
    setUser(null);
    setAuthError(null);
    return;
  }

  setAuthError(
    err instanceof ApiError
      ? err.message
      : 'Unable to verify session. Check your connection and retry.'
  );
}

interface AuthProviderProps {
  readonly children: React.ReactNode;
}

export function AuthProvider({ children }: Readonly<AuthProviderProps>) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const sessionEpochRef = useRef(0);
  const mountedRef = useRef(true);

  const clearSession = useCallback(() => {
    sessionEpochRef.current += 1;
    inFlightMe = null;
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
    setUnauthorizedHandler((requestToken) => {
      // A request from a previous session must not invalidate a newer login.
      if (getStoredToken() !== requestToken) {
        return;
      }
      clearSession();
      router.replace('/login');
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession, router]);

  const applyHydrationResult = useCallback(async (epoch: number) => {
    const token = getStoredToken();
    if (!token) {
      await Promise.resolve();
      if (isCurrentHydration(epoch, sessionEpochRef.current, mountedRef.current)) {
        setAuthError(null);
        setIsLoading(false);
      }
      return;
    }

    try {
      const res = await fetchMeDeduplicated(token);
      if (!isCurrentHydration(epoch, sessionEpochRef.current, mountedRef.current)) {
        return;
      }
      setUser(res.user);
      setAuthError(null);
    } catch (err) {
      if (isCurrentHydration(epoch, sessionEpochRef.current, mountedRef.current)) {
        handleHydrationFailure(err, setUser, setAuthError);
      }
    } finally {
      if (isCurrentHydration(epoch, sessionEpochRef.current, mountedRef.current)) {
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

  const contextValue = useMemo(
    () => ({ user, isLoading, authError, login, logout, retrySession }),
    [user, isLoading, authError, login, logout, retrySession]
  );

  return (
    <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
