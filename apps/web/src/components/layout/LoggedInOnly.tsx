'use client';

import type { ReactNode } from 'react';
import { useAuth } from '@/hooks/useAuth';

export function LoggedInOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading || !user) return null;
  return <>{children}</>;
}
