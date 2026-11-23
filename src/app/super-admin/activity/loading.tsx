import React from 'react';
import { PageSkeleton, ListSkeleton } from '@/components/ui/Skeleton';

export default function ActivityLoading() {
  return (
    <PageSkeleton titleWidth="w-56" subtitleWidth="w-80">
      <ListSkeleton count={8} />
    </PageSkeleton>
  );
}
