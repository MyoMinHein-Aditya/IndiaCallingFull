import React from 'react';
import { PageSkeleton, TranscriptSkeleton } from '@/components/ui/Skeleton';

export default function TranscriptsLoading() {
  return (
    <PageSkeleton titleWidth="w-56" subtitleWidth="w-80">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-3">
          <div className="h-10 bg-neutral-200/80 rounded-xl animate-pulse" />
          <div className="h-20 bg-neutral-200/80 rounded-xl animate-pulse" />
          <div className="h-20 bg-neutral-200/80 rounded-xl animate-pulse" />
          <div className="h-20 bg-neutral-200/80 rounded-xl animate-pulse" />
        </div>
        <div className="lg:col-span-2">
          <TranscriptSkeleton />
        </div>
      </div>
    </PageSkeleton>
  );
}
