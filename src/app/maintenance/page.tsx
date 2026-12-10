'use client';

import React, { useEffect, useState } from 'react';
import { RotateCw, Clock } from 'lucide-react';
import { Button, useToast } from '@/components/ui';
import { StatusLayout } from '@/components/landing/StatusLayout';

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
    <StatusLayout>
      <p className="inline-flex items-center gap-2 text-[13px] text-[#6E6556]">
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full rounded-full bg-[#FF6A00] opacity-60 motion-safe:animate-ping" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FF6A00]" />
        </span>
        Scheduled maintenance
      </p>
      <h1 className="mt-4 font-poster text-[34px] font-semibold leading-[1.05] tracking-tight [font-stretch:125%] sm:text-[52px]">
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
    </StatusLayout>
  );
}
