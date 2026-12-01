'use client';

import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';

export default function HomePage() {
  const { user } = useAuth();

  return (
    <AppShell title="Dashboard">
      <div data-testid="dashboard-ready" className="card-surface p-6 max-w-2xl">
        <h2 className="text-xl font-semibold text-text-primary">
          Hello, {user?.name ?? 'User'}
        </h2>
        <p className="text-sm text-text-muted mt-1">
          Signed in as <span className="text-text-primary font-medium">{user?.role}</span>.
          Dashboard summary metrics will be wired in Slice 2.2.
        </p>
      </div>
    </AppShell>
  );
}
