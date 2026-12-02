'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/Card';

export interface MetricCardProps {
  title: string;
  value: number | string;
  unit?: string;
  description?: React.ReactNode;
  icon?: LucideIcon;
  /** Kept for backwards compatibility; the card is intentionally monochrome. */
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'brand' | 'teal';
  href?: string;
  /** Optional 0–100 meter rendered under the value (e.g. credit utilisation). */
  meter?: number;
  /** Tone of the meter fill. */
  meterTone?: 'accent' | 'warning' | 'danger';
  /** Small status dot shown before the label (e.g. live / attention). */
  status?: 'live' | 'attention' | 'critical';
}

const METER_TONE: Record<NonNullable<MetricCardProps['meterTone']>, string> = {
  accent: 'bg-[#FF6A00]',
  warning: 'bg-[#B26A00]',
  danger: 'bg-[#C62828]',
};

const STATUS_DOT: Record<NonNullable<MetricCardProps['status']>, string> = {
  live: 'bg-[#00C853]',
  attention: 'bg-[#B26A00]',
  critical: 'bg-[#C62828]',
};

export function MetricCard({
  title,
  value,
  unit,
  description,
  icon: Icon,
  href,
  meter,
  meterTone = 'accent',
  status,
}: MetricCardProps) {
  const clampedMeter =
    typeof meter === 'number' ? Math.min(100, Math.max(0, Math.round(meter))) : null;

  const cardInner = (
    <Card
      padding="md"
      hoverable={Boolean(href)}
      className="h-full flex flex-col justify-between gap-4"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-xs font-medium text-[#6E6556] truncate">
          {status && (
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT[status]}`}
              aria-hidden="true"
            />
          )}
          {Icon && <Icon className="w-3.5 h-3.5 shrink-0 text-[#A3998A]" aria-hidden="true" />}
          <span className="truncate">{title}</span>
        </span>
        {href && (
          <ArrowUpRight
            className="w-3.5 h-3.5 shrink-0 text-[#A3998A] transition-colors group-hover:text-[#E65C00]"
            aria-hidden="true"
          />
        )}
      </div>

      <div>
        <div className="flex items-baseline gap-1.5 text-[#17150F]">
          <span className="font-display text-[32px] leading-none tabular-nums tracking-tight">
            {value}
          </span>
          {unit && <span className="text-xs font-medium text-[#6E6556]">{unit}</span>}
        </div>

        {clampedMeter !== null && (
          <div
            className="mt-3 h-1 w-full rounded-full bg-[#EDE6D8] overflow-hidden"
            role="meter"
            aria-label={`${title} utilisation`}
            aria-valuenow={clampedMeter}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              style={{ width: `${clampedMeter}%` }}
              className={`h-full rounded-full motion-safe:transition-[width] motion-safe:duration-300 ${METER_TONE[meterTone]}`}
            />
          </div>
        )}

        {description && (
          <p className="text-xs text-[#6E6556] mt-2 leading-snug">{description}</p>
        )}
      </div>
    </Card>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block h-full group rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F1E8]"
      >
        {cardInner}
      </Link>
    );
  }

  return cardInner;
}

export default MetricCard;
