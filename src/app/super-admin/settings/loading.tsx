import React from 'react';
import { PageSkeleton, FormSkeleton } from '@/components/ui/Skeleton';

export default function SuperAdminSettingsLoading() {
  return (
    <PageSkeleton titleWidth="w-56" subtitleWidth="w-80">
      <FormSkeleton fields={6} />
    </PageSkeleton>
  );
}
