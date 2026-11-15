'use client';

import React from 'react';
import { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: number | string;
  unit?: string;
  description?: string;
  icon: LucideIcon;
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'brand';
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
    default: 'text-zinc-400 bg-zinc-800/60 border-zinc-700/40',
    success: 'text-emerald-400 bg-emerald-950/40 border-emerald-800/40',
    warning: 'text-amber-400 bg-amber-950/40 border-amber-800/40',
    danger: 'text-rose-400 bg-rose-950/40 border-rose-800/40',
    brand: 'text-brand bg-brand/10 border-brand/20',
  };

  return (
    <div className="bg-[#121214] border border-zinc-800/80 rounded-xl p-4 flex flex-col justify-between hover:border-zinc-700/80 transition-all shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-zinc-400 uppercase tracking-wider">{title}</span>
        <div className={`p-2 rounded-lg border ${iconColors[variant]}`}>
          <Icon className="w-4 h-4 shrink-0" />
        </div>
      </div>
      <div className="mt-3">
        <div className="text-2xl font-bold tracking-tight text-white flex items-baseline gap-1">
          <span>{value}</span>
          {unit && <span className="text-xs font-normal text-zinc-500">{unit}</span>}
        </div>
        {description && (
          <p className="text-[11px] text-zinc-500 mt-1">{description}</p>
        )}
      </div>
    </div>
  );
}
