import React from 'react';
import { Flame, Zap, Snowflake, CircleDot } from 'lucide-react';

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
}

export function Skeleton({ className = '', ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse bg-[#E6DFD1]/80 rounded-xl ${className}`}
      {...props}
    />
  );
}

export function MetricCardSkeleton() {
  return (
    <div className="p-5 rounded-2xl border border-[#E6DFD1] bg-[#FFFDF8] shadow-xs space-y-3">
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-8 rounded-xl" />
      </div>
      <Skeleton className="h-7 w-24" />
      <Skeleton className="h-3 w-36" />
    </div>
  );
}

export const MetricSkeleton = MetricCardSkeleton;

export function ChartSkeleton() {
  return (
    <div className="p-6 rounded-2xl border border-[#E6DFD1] bg-[#FFFDF8] shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3 w-48" />
        </div>
        <Skeleton className="h-8 w-24 rounded-xl" />
      </div>
      <div className="h-48 flex items-end justify-between gap-2 pt-6 px-2">
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
            <Skeleton
              className="w-full rounded-t-lg"
              style={{ height: `${25 + ((i * 12) % 65)}%` }}
            />
            <Skeleton className="h-3 w-6" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function TableRowSkeleton({ cols = 5 }: { cols?: number }) {
  return (
    <div className="p-4 flex items-center gap-4">
      {Array.from({ length: cols }).map((_, c) => (
        <Skeleton key={c} className="h-4 flex-1" />
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="w-full border border-[#E6DFD1] rounded-2xl overflow-hidden bg-[#FFFDF8] shadow-xs">
      <div className="p-4 border-b border-[#E6DFD1] flex items-center gap-4 bg-[#FAF7F0]">
        {Array.from({ length: cols }).map((_, i) => (
          <Skeleton key={i} className="h-4 flex-1" />
        ))}
      </div>
      <div className="divide-y divide-[#E6DFD1]">
        {Array.from({ length: rows }).map((_, r) => (
          <TableRowSkeleton key={r} cols={cols} />
        ))}
      </div>
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div className="p-5 rounded-2xl border border-[#E6DFD1] bg-[#FFFDF8] shadow-xs space-y-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="w-10 h-10 rounded-xl" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
        <Skeleton className="h-5 w-16 rounded-lg" />
      </div>
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-4/5" />
      <div className="pt-2 border-t border-[#E6DFD1] flex items-center justify-between">
        <Skeleton className="h-7 w-24 rounded-xl" />
        <Skeleton className="h-7 w-20 rounded-xl" />
      </div>
    </div>
  );
}

export function AgentCardSkeleton() {
  return (
    <div className="p-5 rounded-2xl border border-[#E6DFD1] bg-[#FFFDF8] shadow-xs space-y-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="w-11 h-11 rounded-2xl" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-32" />
            <div className="flex items-center gap-1.5">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
        </div>
        <Skeleton className="h-5 w-16 rounded-lg" />
      </div>
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-3/4" />
      <div className="pt-3 border-t border-[#E6DFD1] flex items-center justify-between">
        <Skeleton className="h-7 w-24 rounded-xl" />
        <div className="flex items-center gap-1.5">
          <Skeleton className="h-7 w-16 rounded-xl" />
          <Skeleton className="h-7 w-7 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function CampaignCardSkeleton() {
  return (
    <div className="p-5 rounded-2xl border border-[#E6DFD1] bg-[#FFFDF8] shadow-xs space-y-4">
      <div className="flex items-start justify-between">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton className="h-5 w-16 rounded-lg" />
      </div>
      <div className="space-y-1.5">
        <div className="flex justify-between">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 w-10" />
        </div>
        <Skeleton className="h-2 w-full rounded-full" />
      </div>
      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E6DFD1]">
        <Skeleton className="h-8 rounded-lg" />
        <Skeleton className="h-8 rounded-lg" />
        <Skeleton className="h-8 rounded-lg" />
      </div>
    </div>
  );
}

export function LeadCardSkeleton() {
  return (
    <div className="p-4 rounded-2xl border border-[#E6DFD1] bg-[#FFFDF8] shadow-xs space-y-3">
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton className="h-5 w-14 rounded-lg" />
      </div>
      <div className="flex items-center justify-between pt-1">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-4 w-12 rounded-md" />
      </div>
      <div className="pt-2 border-t border-[#E6DFD1] flex items-center justify-between">
        <Skeleton className="h-6 w-20 rounded-lg" />
        <Skeleton className="h-6 w-16 rounded-lg" />
      </div>
    </div>
  );
}

export function CalendarSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between p-4 border border-[#E6DFD1] rounded-2xl bg-[#FFFDF8] shadow-xs">
        <Skeleton className="h-6 w-36" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-20 rounded-xl" />
          <Skeleton className="h-8 w-20 rounded-xl" />
        </div>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: 7 }).map((_, i) => (
          <Skeleton key={i} className="h-8 rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: 35 }).map((_, i) => (
          <div key={i} className="h-24 p-2 rounded-xl border border-[#E6DFD1] bg-[#FFFDF8] space-y-1.5">
            <Skeleton className="h-3 w-4" />
            {i % 4 === 0 && <Skeleton className="h-5 w-full rounded-md" />}
          </div>
        ))}
      </div>
    </div>
  );
}

export function FormSkeleton({ fields = 4 }: { fields?: number }) {
  return (
    <div className="p-6 rounded-2xl border border-[#E6DFD1] bg-[#FFFDF8] shadow-xs space-y-5">
      <div className="space-y-1.5 pb-3 border-b border-[#E6DFD1]">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-3 w-64" />
      </div>
      <div className="space-y-4">
        {Array.from({ length: fields }).map((_, i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-9 w-full rounded-xl" />
          </div>
        ))}
      </div>
      <div className="pt-3 border-t border-[#E6DFD1] flex justify-end gap-2">
        <Skeleton className="h-9 w-20 rounded-xl" />
        <Skeleton className="h-9 w-28 rounded-xl" />
      </div>
    </div>
  );
}

export function DetailPanelSkeleton() {
  return (
    <div className="space-y-6">
      <div className="p-6 rounded-2xl border border-[#E6DFD1] bg-[#FFFDF8] shadow-xs space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <Skeleton className="w-14 h-14 rounded-2xl" />
            <div className="space-y-2">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
          <Skeleton className="h-6 w-24 rounded-lg" />
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="p-6 rounded-2xl border border-[#E6DFD1] bg-[#FFFDF8] shadow-xs space-y-3">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-3/4" />
          </div>
        </div>
        <div className="space-y-4">
          <div className="p-6 rounded-2xl border border-[#E6DFD1] bg-[#FFFDF8] shadow-xs space-y-3">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

export const DetailSkeleton = DetailPanelSkeleton;

export function TranscriptSkeleton() {
  return (
    <div className="p-6 rounded-2xl border border-[#E6DFD1] bg-[#FFFDF8] shadow-xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-[#E6DFD1]">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <Skeleton className="w-7 h-7 rounded-lg shrink-0" />
          <div className="p-4 rounded-2xl bg-[#F5F1E8] max-w-md w-3/4 space-y-1.5">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
          </div>
        </div>
        <div className="flex items-start gap-3 justify-end">
          <div className="p-4 rounded-2xl bg-[#FFF4E8] max-w-md w-2/3 space-y-1.5">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="w-7 h-7 rounded-lg shrink-0" />
        </div>
        <div className="flex items-start gap-3">
          <Skeleton className="w-7 h-7 rounded-lg shrink-0" />
          <div className="p-4 rounded-2xl bg-[#F5F1E8] max-w-md w-4/5 space-y-1.5">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function BillingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCardSkeleton />
        <MetricCardSkeleton />
        <MetricCardSkeleton />
      </div>
      <TableSkeleton rows={5} cols={5} />
    </div>
  );
}

export function DocumentListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="p-5 rounded-2xl border border-[#E6DFD1] bg-[#FFFDF8] shadow-xs space-y-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <Skeleton className="w-9 h-9 rounded-xl" />
              <div className="space-y-1">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
            <Skeleton className="h-5 w-16 rounded-lg" />
          </div>
          <Skeleton className="h-3 w-full" />
          <div className="pt-2 border-t border-[#E6DFD1] flex items-center justify-between">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-6 w-16 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="border border-[#E6DFD1] rounded-2xl divide-y divide-[#E6DFD1] bg-[#FFFDF8] shadow-xs">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1">
            <Skeleton className="w-8 h-8 rounded-lg" />
            <div className="space-y-1 flex-1">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-3 w-28" />
            </div>
          </div>
          <Skeleton className="h-6 w-20 rounded-lg" />
        </div>
      ))}
    </div>
  );
}

export function SectionSkeleton() {
  return (
    <div className="p-6 rounded-2xl border border-[#E6DFD1] bg-[#FFFDF8] shadow-xs space-y-4">
      <div className="space-y-1.5 pb-3 border-b border-[#E6DFD1]">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-3 w-64" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-5/6" />
        <Skeleton className="h-3 w-4/6" />
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E6DFD1] pb-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-3.5 w-72" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24 rounded-xl" />
          <Skeleton className="h-9 w-28 rounded-xl" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCardSkeleton />
        <MetricCardSkeleton />
        <MetricCardSkeleton />
        <MetricCardSkeleton />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <ChartSkeleton />
        </div>
        <div>
          <SectionSkeleton />
        </div>
      </div>

      <TableSkeleton rows={5} cols={5} />
    </div>
  );
}

export function ScoringModalSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="bg-[#FAF7F0] rounded-2xl border border-[#E6DFD1] p-4 space-y-3">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-72" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-[#FFFDF8] p-3 rounded-xl border border-[#E6DFD1] shadow-xs space-y-2">
              <Skeleton className="h-4 w-24" />
              <div className="flex items-center gap-2">
                <Skeleton className="h-3 w-12" />
                <Skeleton className="h-7 w-16 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-3 w-80" />
        </div>
        <div className="space-y-2.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-[#FFFDF8] p-3.5 rounded-2xl border border-[#E6DFD1] flex items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3 flex-1">
                <Skeleton className="w-9 h-5 rounded-full" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-3.5 w-36" />
                  <Skeleton className="h-2.5 w-64" />
                </div>
              </div>
              <Skeleton className="h-7 w-20 rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const KANBAN_COLUMNS = [
  { label: 'Hot', icon: Flame, iconColor: 'text-[#E65C00]' },
  { label: 'Warm', icon: Zap, iconColor: 'text-[#D97706]' },
  { label: 'Cold', icon: Snowflake, iconColor: 'text-[#2563EB]' },
  { label: 'Unqualified', icon: CircleDot, iconColor: 'text-[#6E6556]' },
] as const;

export function KanbanSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
      {KANBAN_COLUMNS.map(({ label, icon: Icon, iconColor }) => (
        <div
          key={label}
          className="bg-[#FAF7F0] rounded-2xl border border-[#E6DFD1] p-4 flex flex-col gap-3 min-h-[480px]"
        >
          <div className="flex items-center justify-between pb-2 border-b border-[#E6DFD1]">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E6556]">
              <Icon className={`w-3.5 h-3.5 ${iconColor}`} aria-hidden="true" />
              {label}
            </span>
            <Skeleton className="h-4 w-6 rounded-md" />
          </div>
          <div className="space-y-3 flex-1">
            <CardSkeleton />
            <CardSkeleton />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton({
  titleWidth = 'w-48',
  subtitleWidth = 'w-72',
  children,
}: {
  titleWidth?: string;
  subtitleWidth?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E6DFD1] pb-5">
        <div className="space-y-2">
          <Skeleton className={`h-6 ${titleWidth}`} />
          <Skeleton className={`h-3 ${subtitleWidth}`} />
        </div>
        <Skeleton className="h-9 w-28 rounded-xl" />
      </div>
      {children || <TableSkeleton rows={6} cols={5} />}
    </div>
  );
}
