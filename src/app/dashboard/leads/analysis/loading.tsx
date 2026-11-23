import React from 'react';
import { PageSkeleton, ChartSkeleton, TableSkeleton } from '@/components/ui/Skeleton';

export default function LeadAnalysisLoading() {
  return (
    <PageSkeleton titleWidth="w-56" subtitleWidth="w-80">
      <div className="space-y-6">
        <ChartSkeleton />
        <TableSkeleton rows={5} cols={5} />
      </div>
    </PageSkeleton>
  );
}
