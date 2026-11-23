import React from 'react';
import { PageSkeleton, MetricCardSkeleton, ChartSkeleton, TableSkeleton } from '@/components/ui/Skeleton';

export default function SuperAdminLoading() {
  return (
    <PageSkeleton titleWidth="w-56" subtitleWidth="w-80">
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCardSkeleton />
          <MetricCardSkeleton />
          <MetricCardSkeleton />
          <MetricCardSkeleton />
        </div>
        <ChartSkeleton />
        <TableSkeleton rows={5} cols={5} />
      </div>
    </PageSkeleton>
  );
}
