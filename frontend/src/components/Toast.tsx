'use client';

import { useEffect } from 'react';
import { useAppStore } from '@/store/appStore';
import { APP_CONFIG } from '@/lib/config';

export function Toast() {
  const toast = useAppStore((s) => s.toast);
  const setToast = useAppStore((s) => s.setToast);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), APP_CONFIG.TOAST_TIMEOUT);
    return () => clearTimeout(t);
  }, [toast, setToast]);

  if (!toast) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[9999] bg-gray-900 text-white px-6 py-3 rounded-lg shadow-lg text-sm">
      {toast}
    </div>
  );
}
