'use client';

import React, { useEffect, useState } from 'react';
import { Wrench, RotateCw, Clock, ShieldAlert } from 'lucide-react';
import { Button, Card, CardContent, Badge, IndiaCallingLogo, useToast } from '@/components/ui';

export default function MaintenancePage() {
  const { toast } = useToast();
  const [checking, setChecking] = useState(false);
  const [maintenance, setMaintenance] = useState<{
    enabled: boolean;
    message: string;
    estimatedEndTime: string | null;
  }>({
    enabled: true,
    message:
      "Our platform is temporarily undergoing scheduled maintenance.\nWe're working to restore services as quickly as possible.\nPlease check back shortly.",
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
    <div className="min-h-dvh bg-[#F4F4F5] text-[#18181B] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex justify-center">
          <IndiaCallingLogo size="md" showBadge badgeText="STATUS" />
        </div>

        <Card className="shadow-[0_12px_36px_rgba(24,24,27,0.07)] overflow-hidden">
          {/* Graphite Status Header */}
          <div className="bg-[#18181B] px-6 py-4 flex items-center justify-between border-b border-[#27272A]">
            <div className="flex items-center gap-2 text-xs font-medium text-white">
              <ShieldAlert className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
              <span>Scheduled Infrastructure Window</span>
            </div>
            <Badge
              variant="warning"
              size="sm"
              dot
              className="bg-[#27272A] border-white/15 text-[#FED7AA]"
            >
              Maintenance Active
            </Badge>
          </div>

          <CardContent className="p-6 sm:p-10 text-center space-y-6">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] flex items-center justify-center text-[#EA580C]">
              <Wrench className="w-7 h-7" aria-hidden="true" />
            </div>

            <div className="space-y-2.5">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B]">
                We&apos;re Under Maintenance
              </h1>
              <div className="text-sm text-[#71717A] leading-relaxed max-w-md mx-auto whitespace-pre-line">
                {maintenance.message ||
                  "Our platform is temporarily undergoing scheduled maintenance.\nWe're working to restore services as quickly as possible.\nPlease check back shortly."}
              </div>
            </div>

            {maintenance.estimatedEndTime && (
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] bg-[#F4F4F5] border border-[#E4E4E7] text-xs text-[#18181B] font-medium">
                <Clock className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
                <span>
                  Estimated Restoration:{' '}
                  <span className="font-mono">
                    {new Date(maintenance.estimatedEndTime).toLocaleString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                    })}{' '}
                    IST
                  </span>
                </span>
              </div>
            )}

            <div className="pt-1 flex justify-center">
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={() => checkStatus(true)}
                loading={checking}
                leftIcon={!checking ? <RotateCw className="w-4 h-4" aria-hidden="true" /> : undefined}
              >
                {checking ? 'Checking Status...' : 'Refresh / Check Again'}
              </Button>
            </div>

            <p className="text-xs text-[#71717A] pt-2 border-t border-[#E4E4E7]">
              IndiaCalling.ai Platform Telephony &amp; Infrastructure Operations
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
