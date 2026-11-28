'use client';

import React from 'react';
import Link from 'next/link';
import { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/Card';

export interface MetricCardProps {
  title: string;
  value: number | string;
  unit?: string;
  description?: string;
  icon: LucideIcon;
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'brand' | 'teal';
  href?: string;
}

export function MetricCard({
  title,
  value,
  unit,
  description,
  icon: Icon,
  variant = 'default',
  href,
}: MetricCardProps) {
  const iconColors: Record<NonNullable<MetricCardProps['variant']>, string> = {
    default: 'text-[#71717A] bg-[#F4F4F5] border-[#E4E4E7]',
    success: 'text-[#16A34A] bg-[#F0FDF4] border-[#BBF7D0]',
    warning: 'text-[#D97706] bg-[#FFFBEB] border-[#FDE68A]',
    danger: 'text-[#DC2626] bg-[#FEF2F2] border-[#FECACA]',
    brand: 'text-[#EA580C] bg-[#FFF7ED] border-[#FED7AA]',
    teal: 'text-[#2563EB] bg-[#EFF6FF] border-[#BFDBFE]',
  };

  const cardInner = (
    <Card
      padding="sm"
      hoverable={Boolean(href)}
      className="h-full flex flex-col justify-between transition-all duration-150"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-[#71717A] uppercase tracking-wider truncate">
          {title}
        </span>
        <div
          className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${iconColors[variant]}`}
        >
          <Icon className="w-4 h-4 shrink-0" />
        </div>
      </div>

      <div className="mt-3">
        <div className="text-2xl font-semibold tracking-tight text-[#18181B] font-mono flex items-baseline gap-1.5">
          <span>{value}</span>
          {unit && (
            <span className="text-xs font-sans font-medium text-[#71717A]">{unit}</span>
          )}
        </div>
        {description && (
          <p className="text-[11px] text-[#71717A] mt-1 truncate">{description}</p>
        )}
      </div>
    </Card>
  );

  if (href) {
    return (
      <Link href={href} className="block h-full group">
        {cardInner}
      </Link>
    );
  }

  return cardInner;
}

export default MetricCard;
