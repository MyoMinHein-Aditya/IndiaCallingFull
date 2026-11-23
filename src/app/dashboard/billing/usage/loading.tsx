import React from 'react';
import { PageSkeleton, MetricCardSkeleton, TableSkeleton } from '@/components/ui/Skeleton';

export default function UsageLoading() {
  return (
    <PageSkeleton titleWidth="w-48" subtitleWidth="w-72">
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <MetricCardSkeleton />
          <MetricCardSkeleton />
          <MetricCardSkeleton />
        </div>
        <TableSkeleton rows={6} cols={5} />
      </div>
    </PageSkeleton>
  );
}
