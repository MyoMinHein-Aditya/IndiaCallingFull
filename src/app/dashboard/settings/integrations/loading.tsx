import React from 'react';
import { PageSkeleton, SectionSkeleton } from '@/components/ui/Skeleton';

export default function IntegrationsLoading() {
  return (
    <PageSkeleton titleWidth="w-56" subtitleWidth="w-80">
      <div className="space-y-4">
        <SectionSkeleton />
        <SectionSkeleton />
      </div>
    </PageSkeleton>
  );
}
