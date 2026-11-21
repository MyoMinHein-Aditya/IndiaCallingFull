'use client';

import React from 'react';
import { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: number | string;
  unit?: string;
  description?: string;
  icon: LucideIcon;
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'brand' | 'teal';
}

export function MetricCard({
  title,
  value,
  unit,
  description,
  icon: Icon,
  variant = 'default',
}: MetricCardProps) {
  const iconColors = {
    default: 'text-neutral-500 bg-neutral-100 border-neutral-200',
    success: 'text-[#00B853] bg-emerald-50 border-emerald-200',
    warning: 'text-amber-600 bg-amber-50 border-amber-200',
    danger: 'text-rose-600 bg-rose-50 border-rose-200',
    brand: 'text-[#FF6A00] bg-orange-50 border-orange-200',
    teal: 'text-teal-600 bg-teal-50 border-teal-200',
  };

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 flex flex-col justify-between hover:border-orange-200/80 hover:shadow-md transition-all duration-200 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">{title}</span>
        <div className={`p-2 rounded-xl border ${iconColors[variant]} transition-transform duration-200 hover:scale-105`}>
          <Icon className="w-4 h-4 shrink-0" />
        </div>
      </div>
      <div className="mt-3">
        <div className="text-2xl font-bold tracking-tight text-neutral-900 flex items-baseline gap-1">
          <span>{value}</span>
          {unit && <span className="text-xs font-normal text-neutral-400">{unit}</span>}
        </div>
        {description && (
          <p className="text-[11px] text-neutral-400 mt-1 truncate">{description}</p>
        )}
      </div>
    </div>
  );
}
