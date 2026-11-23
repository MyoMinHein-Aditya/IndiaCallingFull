import React from 'react';
import { PageSkeleton, SectionSkeleton } from '@/components/ui/Skeleton';

export default function NotificationsLoading() {
  return (
    <PageSkeleton titleWidth="w-56" subtitleWidth="w-80">
      <SectionSkeleton />
    </PageSkeleton>
  );
}
