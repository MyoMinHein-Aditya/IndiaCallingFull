import React from 'react';
import { PageSkeleton, CardSkeleton } from '@/components/ui/Skeleton';

export default function RecordingsLoading() {
  return (
    <PageSkeleton titleWidth="w-52" subtitleWidth="w-80">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    </PageSkeleton>
  );
}
