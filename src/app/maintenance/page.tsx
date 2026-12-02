'use client';

import React, { useEffect, useState } from 'react';
import { RotateCw, Clock } from 'lucide-react';
import { Button, IndiaCallingLogo, useToast } from '@/components/ui';

const DEFAULT_MESSAGE =
  "Our platform is temporarily undergoing scheduled maintenance.\nWe're working to restore services as quickly as possible.\nPlease check back shortly.";

export default function MaintenancePage() {
  const { toast } = useToast();
  const [checking, setChecking] = useState(false);
  const [maintenance, setMaintenance] = useState<{
    enabled: boolean;
    message: string;
    estimatedEndTime: string | null;
  }>({
    enabled: true,
    message: DEFAULT_MESSAGE,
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
          toast.success('Maintenance is finished. Taking you to your workspace.');
          window.location.href = '/dashboard';
        } else if (isManualClick) {
          toast.info('Maintenance is still in progress. Please check again shortly.');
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-dvh flex flex-col text-[#17150F]">
      <header className="mx-auto w-full max-w-[1240px] px-5 sm:px-8 h-16 flex items-center">
        <IndiaCallingLogo size="sm" />
      </header>

      <main className="flex-1 flex items-center">
        <div className="mx-auto w-full max-w-[1240px] px-5 sm:px-8 py-16 grid gap-12 md:grid-cols-12 md:items-center">
          <div className="md:col-span-7">
            <p className="inline-flex items-center gap-2 text-[13px] text-[#6E6556]">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full rounded-full bg-[#FF6A00] opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FF6A00]" />
              </span>
              Scheduled maintenance
            </p>
            <h1 className="mt-4 font-display text-[40px] leading-[1.05] sm:text-[56px] text-[#17150F]">
              We&apos;ll be back shortly.
            </h1>
            <div className="mt-5 max-w-md text-[15px] leading-relaxed text-[#6E6556] whitespace-pre-line">
              {maintenance.message || DEFAULT_MESSAGE}
            </div>

            {maintenance.estimatedEndTime && (
              <p className="mt-6 inline-flex items-center gap-2 rounded-[10px] border border-[#E6DFD1] bg-[#FFFDF8] px-3.5 py-2 text-[13px] text-[#17150F]">
                <Clock className="h-4 w-4 text-[#E65C00] shrink-0" aria-hidden="true" />
                Expected back by
                <span className="font-medium tabular-nums">
                  {new Date(maintenance.estimatedEndTime).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                  })}{' '}
                  IST
                </span>
              </p>
            )}

            <div className="mt-9">
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={() => checkStatus(true)}
                loading={checking}
                leftIcon={!checking ? <RotateCw className="h-4 w-4" aria-hidden="true" /> : undefined}
              >
                {checking ? 'Checking' : 'Check again'}
              </Button>
            </div>
          </div>

          <div className="hidden md:block md:col-span-4 md:col-start-9" aria-hidden="true">
            <svg viewBox="0 0 240 300" className="w-full max-w-[280px] ml-auto">
              <path d="M20 300 V120 A100 100 0 0 1 220 120 V300 Z" fill="#E3D8C5" />
              <path d="M38 300 V126 A86 86 0 0 1 210 126 V300 Z" fill="#FFFDF8" />
              <path d="M38 300 V250 H210 V300 Z" fill="#F3E7D6" />
              {/* scaffold lines */}
              <g stroke="#CDBFA6" strokeWidth="1.25">
                <line x1="70" x2="70" y1="140" y2="300" />
                <line x1="178" x2="178" y1="140" y2="300" />
                <line x1="62" x2="186" y1="180" y2="180" />
                <line x1="62" x2="186" y1="240" y2="240" />
                <line x1="70" x2="178" y1="180" y2="240" />
              </g>
              <circle cx="124" cy="150" r="9" fill="#FF6A00" opacity="0.9" />
              <line x1="0" x2="240" y1="299.5" y2="299.5" stroke="#D6CCB9" />
            </svg>
          </div>
        </div>
      </main>

      <footer className="mx-auto w-full max-w-[1240px] px-5 sm:px-8 py-6 text-[12px] text-[#A3998A]">
        IndiaCalling.ai platform operations
      </footer>
    </div>
  );
}
