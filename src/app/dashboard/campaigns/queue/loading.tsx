import React from 'react';
import { PageSkeleton, TableSkeleton } from '@/components/ui/Skeleton';

export default function CampaignQueueLoading() {
  return (
    <PageSkeleton titleWidth="w-56" subtitleWidth="w-80">
      <TableSkeleton rows={6} cols={5} />
    </PageSkeleton>
  );
}
