'use client';

import { Boxes, LayoutDashboard, LogOut, Moon, Package, ShoppingCart, Sun } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { DiamondLoader } from '@/components/ui/DiamondLoader';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

interface NavItem {
  href: string;
  label: string;
  testId: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Dashboard', testId: 'nav-dashboard', icon: LayoutDashboard },
  { href: '/products', label: 'Products', testId: 'nav-products', icon: Package },
  { href: '/inventory', label: 'Inventory', testId: 'nav-inventory', icon: Boxes },
  { href: '/sales', label: 'Sales', testId: 'nav-sales', icon: ShoppingCart },
];

interface AppShellProps {
  readonly title: string;
  readonly children: React.ReactNode;
}

export function AppShell({
  title,
  children,
}: Readonly<AppShellProps>) {
  const { user, isLoading, authError, logout, retrySession } = useAuth();
  const { theme, toggleTheme } = useTheme();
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
              className="rounded-xl border border-border-subtle bg-input-bg px-4 py-2 text-sm text-text-primary hover:border-accent-coral transition cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading || !user) {
    return <DiamondLoader testId="auth-loading" fullScreen />;
  }

  const isAdmin = user.role === 'ADMIN';

  return (
    <div className="min-h-screen bg-canvas text-text-primary flex flex-col md:flex-row">
      <aside className="bg-rail border-b md:border-b-0 md:border-r border-border-subtle md:w-20 sticky top-0 z-30 md:h-screen flex md:flex-col items-center justify-between px-4 py-3 md:py-6 shrink-0">
        <Link
          href="/"
          aria-label="Inventory Console Home"
          className="h-10 w-10 rounded-2xl overflow-hidden border border-border-subtle flex items-center justify-center shrink-0"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/app-logo.webp"
            alt="Inventory Console"
            width={40}
            height={40}
            className="h-10 w-10 object-cover"
          />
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
        <header className="sticky top-0 z-20 bg-canvas border-b border-border-subtle px-6 py-3.5 relative flex items-center justify-between gap-4">
          <div className="hidden md:block w-48" aria-hidden="true" />

          <h1 className="text-lg font-semibold tracking-tight text-text-primary md:absolute md:left-1/2 md:-translate-x-1/2">
            {title}
          </h1>

          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={toggleTheme}
              data-testid="theme-toggle"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="h-9 w-9 rounded-xl border border-border-subtle bg-input-bg flex items-center justify-center text-text-muted hover:text-text-primary transition cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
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
                isAdmin ? 'ring-accent-yellow' : 'ring-accent-mint'
              }`}
            />
          </div>
        </header>

        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
