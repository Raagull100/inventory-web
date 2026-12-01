'use client';

import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const { user, isLoading, login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const loginInFlightRef = useRef(false);

  useEffect(() => {
    if (!isLoading && user) {
      router.replace('/');
    }
  }, [isLoading, user, router]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loginInFlightRef.current) return;
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both email and password.');
      return;
    }

    const isValidEmail =
      trimmedEmail.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);
    if (!isValidEmail) {
      setError('Please enter a valid email address.');
      return;
    }

    loginInFlightRef.current = true;
    setSubmitting(true);
    try {
      await login(trimmedEmail, password);
      router.replace('/');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to reach the server. Please try again.');
      }
    } finally {
      loginInFlightRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md card-surface p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-7">
          <div className="h-11 w-11 rounded-2xl overflow-hidden border border-border-subtle flex items-center justify-center shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/app-logo.webp"
              alt="Inventory Console"
              width={44}
              height={44}
              className="h-11 w-11 object-cover"
            />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-text-primary tracking-tight">
              Inventory Console
            </h1>
            <p className="text-xs text-text-muted">Sign in to manage stock &amp; sales</p>
          </div>
        </div>

        {error && (
          <div
            data-testid="login-error"
            role="alert"
            className="mb-5 rounded-xl border border-[var(--badge-coral-border)] bg-[var(--badge-coral-bg)] px-4 py-3 text-sm text-accent-coral"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="block text-xs font-medium text-text-muted mb-1.5">
              Email address
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-text-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                data-testid="login-email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@inventory.local"
                className="pill-input w-full pl-11 pr-4 py-2.5 text-sm placeholder:text-text-muted"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-medium text-text-muted mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="h-4 w-4 text-text-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                data-testid="login-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="pill-input w-full pl-11 pr-11 py-2.5 text-sm placeholder:text-text-muted"
              />
              <button
                type="button"
                data-testid="login-password-toggle"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary transition cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            data-testid="login-submit"
            className="btn-primary w-full py-2.5 text-sm mt-2 cursor-pointer"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </main>
  );
}
