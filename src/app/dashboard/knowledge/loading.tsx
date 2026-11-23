import React from 'react';
import { PageSkeleton, DocumentListSkeleton } from '@/components/ui/Skeleton';

export default function KnowledgeLoading() {
  return (
    <PageSkeleton titleWidth="w-56" subtitleWidth="w-80">
      <DocumentListSkeleton count={6} />
    </PageSkeleton>
  );
}
