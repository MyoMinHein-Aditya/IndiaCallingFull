import React from 'react';
import { PageSkeleton, TableSkeleton } from '@/components/ui/Skeleton';

export default function InvoicesLoading() {
  return (
    <PageSkeleton titleWidth="w-48" subtitleWidth="w-72">
      <TableSkeleton rows={6} cols={5} />
    </PageSkeleton>
  );
}
