'use client';

import { useEffect } from 'react';
import { AdminNav } from '@/components/AdminNav';
import { useAppStore } from '@/store/appStore';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const setAdminMode = useAppStore((s) => s.setAdminMode);

  useEffect(() => {
    setAdminMode(true);
    document.body.classList.add('admin-layout');
    return () => document.body.classList.remove('admin-layout');
  }, [setAdminMode]);

  return (
    <>
      <AdminNav activeTab="" />
      <main className="min-h-screen p-4 md:p-6 lg:p-8 bg-gray-50">{children}</main>
    </>
  );
}
