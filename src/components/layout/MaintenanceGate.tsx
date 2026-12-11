'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Shield, Wrench } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { websiteSettingsRepository } from '@/lib/repositories';
import { defaultWebsiteSettings } from '@/lib/defaultData';

export function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const { isAdmin, loading: authLoading } = useAuth();
  const [maintenanceState, setMaintenanceState] = useState<{
    enabled: boolean;
    message: string;
  }>({
    enabled: false,
    message: defaultWebsiteSettings.maintenanceMessage,
  });

  useEffect(() => {
    let isMounted = true;
    websiteSettingsRepository
      .get()
      .then((settings) => {
        if (isMounted && settings) {
          setMaintenanceState({
            enabled: Boolean(settings.maintenanceMode),
            message: settings.maintenanceMessage || defaultWebsiteSettings.maintenanceMessage,
          });
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [pathname]);

  const isAdminRoute = pathname.startsWith('/admin');
  if (maintenanceState.enabled && !isAdminRoute && !authLoading && !isAdmin) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-3xl bg-slate-900 border border-slate-800 p-8 text-center shadow-2xl space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-400 flex items-center justify-center">
            <Wrench className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold font-heading">Scheduled Maintenance</h1>
          <p className="text-sm text-slate-300 leading-relaxed">{maintenanceState.message}</p>
          <div className="pt-2">
            <Link
              href="/admin/login"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition"
            >
              <Shield className="w-4 h-4 text-blue-400" />
              <span>Administrator Sign In</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
