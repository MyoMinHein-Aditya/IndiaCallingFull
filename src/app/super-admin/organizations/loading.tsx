import React from 'react';
import { PageSkeleton, TableSkeleton } from '@/components/ui/Skeleton';

export default function OrganizationsLoading() {
  return (
    <PageSkeleton titleWidth="w-56" subtitleWidth="w-80">
      <TableSkeleton rows={8} cols={6} />
    </PageSkeleton>
  );
}
