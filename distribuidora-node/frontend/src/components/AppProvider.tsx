'use client';

import { useEffect } from 'react';
import { useAppStore } from '@/store/appStore';
import { usePathname } from 'next/navigation';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const loadBootstrap = useAppStore((s) => s.loadBootstrap);
  const persistData = useAppStore((s) => s.persistData);
  const setAdminMode = useAppStore((s) => s.setAdminMode);
  const pathname = usePathname();

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    setAdminMode(pathname.startsWith('/admin'));
  }, [pathname, setAdminMode]);

  useEffect(() => {
    const interval = setInterval(() => persistData({ skipCatalog: true }), 30000);
    return () => clearInterval(interval);
  }, [persistData]);

  return <>{children}</>;
}
