import React from 'react';
import { PageSkeleton, CalendarSkeleton } from '@/components/ui/Skeleton';

export default function AppointmentsLoading() {
  return (
    <PageSkeleton titleWidth="w-56" subtitleWidth="w-80">
      <CalendarSkeleton />
    </PageSkeleton>
  );
}
