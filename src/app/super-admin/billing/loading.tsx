import React from 'react';
import { PageSkeleton, MetricCardSkeleton, TableSkeleton } from '@/components/ui/Skeleton';

export default function SuperAdminBillingLoading() {
  return (
    <PageSkeleton titleWidth="w-56" subtitleWidth="w-80">
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <MetricCardSkeleton />
          <MetricCardSkeleton />
          <MetricCardSkeleton />
        </div>
        <TableSkeleton rows={8} cols={6} />
      </div>
    </PageSkeleton>
  );
}
