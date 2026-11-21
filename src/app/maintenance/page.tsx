'use client';

import React, { useEffect, useState } from 'react';
import { Wrench, RotateCw, Clock, CheckCircle2 } from 'lucide-react';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';
import { useToast } from '@/components/ui/Toast';
import { SilkWaveBackground } from '@/components/layout/SilkWaveBackground';

export default function MaintenancePage() {
  const { toast } = useToast();
  const [checking, setChecking] = useState(false);
  const [maintenance, setMaintenance] = useState<{
    enabled: boolean;
    message: string;
    estimatedEndTime: string | null;
  }>({
    enabled: true,
    message: "Our platform is temporarily undergoing scheduled maintenance.\nWe're working to restore services as quickly as possible.\nPlease check back shortly.",
    estimatedEndTime: null,
  });

  const checkStatus = async (isManualClick = false) => {
    try {
      setChecking(true);
      const res = await fetch('/api/maintenance/status', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setMaintenance(data);
        if (!data.enabled) {
          toast.success('Maintenance complete! Redirecting to workspace...');
          window.location.href = '/dashboard';
        } else if (isManualClick) {
          toast.info('Maintenance is still ongoing. Please check back shortly.');
        }
      }
    } catch {
      // keep maintenance state
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    checkStatus(false);
  }, []);

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-slate-900 flex flex-col items-center justify-center p-4 selection:bg-[#FF6A00]/20 selection:text-slate-900 relative overflow-x-hidden">
      {/* Background ambient silk waves */}
      <SilkWaveBackground />

      <div className="w-full max-w-lg bg-white border border-slate-200/90 rounded-3xl p-8 sm:p-10 shadow-xl shadow-slate-200/50 text-center space-y-6 relative z-10 animate-in fade-in zoom-in-95 duration-200">
        {/* Official IndiaCalling Logo */}
        <div className="flex justify-center mb-2">
          <IndiaCallingLogo size="md" showBadge={false} />
        </div>

        {/* Maintenance Icon Badge */}
        <div className="mx-auto w-16 h-16 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-center text-[#FF6A00] shadow-sm">
          <Wrench className="w-8 h-8" />
        </div>

        {/* Heading & Notice */}
        <div className="space-y-3">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            We&apos;re Under Maintenance
          </h1>
          <div className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto whitespace-pre-line font-medium">
            {maintenance.message || "Our platform is temporarily undergoing scheduled maintenance.\nWe're working to restore services as quickly as possible.\nPlease check back shortly."}
          </div>
        </div>

        {/* Optional Estimated Restoration Time */}
        {maintenance.estimatedEndTime && (
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 font-semibold shadow-xs">
            <Clock className="w-4 h-4 text-[#FF6A00]" />
            <span>
              Estimated Restoration: {new Date(maintenance.estimatedEndTime).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
            </span>
          </div>
        )}

        {/* Action Button: Check Again */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => checkStatus(true)}
            disabled={checking}
            className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-[#FF6A00] hover:bg-[#E85D00] text-white font-bold text-xs shadow-md shadow-orange-500/25 transition-all flex items-center justify-center gap-2 mx-auto active:scale-95 disabled:opacity-60"
          >
            <RotateCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            <span>{checking ? 'Checking Status...' : 'Refresh / Check Again'}</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-400 font-medium">
          India Calling Platform Telephony & Infrastructure Operations
        </p>
      </div>
    </div>
  );
}
