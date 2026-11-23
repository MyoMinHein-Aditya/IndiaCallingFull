import React from 'react';
import { PageSkeleton, FormSkeleton } from '@/components/ui/Skeleton';

export default function SettingsLoading() {
  return (
    <PageSkeleton titleWidth="w-56" subtitleWidth="w-80">
      <FormSkeleton fields={5} />
    </PageSkeleton>
  );
}
