'use client';

import { LayoutDashboard, LogOut, PieChart } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';

interface NavItem {
  href: string;
  label: string;
  testId: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Dashboard', testId: 'nav-dashboard', icon: LayoutDashboard },
];

export function AppShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const { user, isLoading, authError, logout, retrySession } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user && !authError) {
      router.replace('/login');
    }
  }, [isLoading, user, authError, router]);

  if (authError && !user) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center px-4">
        <div data-testid="auth-error" className="card-surface p-6 max-w-md w-full space-y-4">
          <h2 className="text-lg font-semibold text-text-primary">Session verification failed</h2>
          <p className="text-sm text-accent-coral">{authError}</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              data-testid="auth-retry"
              onClick={() => void retrySession()}
              className="btn-primary px-4 py-2 text-sm cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              data-testid="auth-signout"
              onClick={logout}
              className="rounded-xl border border-border-subtle bg-input-bg px-4 py-2 text-sm text-text-primary hover:border-accent-coral/60 transition cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading || !user) {
    return (
      <div
        data-testid="auth-loading"
        className="min-h-screen bg-canvas flex items-center justify-center text-sm text-text-muted"
      >
        Verifying session...
      </div>
    );
  }

  const isAdmin = user.role === 'ADMIN';

  return (
    <div className="min-h-screen bg-canvas text-text-primary flex flex-col md:flex-row">
      <aside className="bg-rail border-b md:border-b-0 md:border-r border-border-subtle md:w-20 sticky top-0 z-30 md:h-screen flex md:flex-col items-center justify-between px-4 py-3 md:py-6 shrink-0">
        <Link
          href="/"
          aria-label="Inventory Console Home"
          className="h-10 w-10 rounded-2xl bg-input-bg border border-border-subtle flex items-center justify-center"
        >
          <PieChart className="h-5 w-5 text-accent-lavender" />
        </Link>

        <nav aria-label="Primary" className="flex md:flex-col items-center gap-2 md:gap-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                data-testid={item.testId}
                title={item.label}
                aria-label={item.label}
                className={`h-10 w-10 rounded-xl flex items-center justify-center transition ${
                  active
                    ? 'bg-accent-yellow text-[#141416]'
                    : 'text-text-muted hover:text-text-primary hover:bg-surface'
                }`}
              >
                <Icon className="h-5 w-5" />
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={logout}
          data-testid="logout-button"
          title="Sign out"
          aria-label="Sign out"
          className="h-10 w-10 rounded-xl flex items-center justify-center text-text-muted hover:text-accent-coral hover:bg-surface transition cursor-pointer"
        >
          <LogOut className="h-5 w-5" />
        </button>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-canvas/90 backdrop-blur-md border-b border-border-subtle px-6 py-3.5 relative flex items-center justify-between gap-4">
          <div className="hidden md:block w-48" aria-hidden="true" />

          <h1 className="text-lg font-semibold tracking-tight text-text-primary md:absolute md:left-1/2 md:-translate-x-1/2">
            {title}
          </h1>

          <div className="flex items-center gap-3 ml-auto">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-medium text-text-primary leading-tight">{user.name}</p>
              <p className="text-xs text-text-muted leading-tight">{user.email}</p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={isAdmin ? '/images/avatar-admin.webp' : '/images/avatar-staff.webp'}
              alt={user.role}
              title={`${user.name} (${user.role})`}
              data-testid="user-avatar"
              width={38}
              height={38}
              className={`h-9.5 w-9.5 rounded-full object-cover ring-2 shrink-0 ${
                isAdmin ? 'ring-accent-yellow/70' : 'ring-accent-mint/70'
              }`}
            />
          </div>
        </header>

        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
