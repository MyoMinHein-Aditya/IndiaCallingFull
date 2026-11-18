'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import CallHistoryPage from '../call-history/page';

export default function CallsRedirect() {
  const router = useRouter();

  useEffect(() => {
    // Keep URL clean by pushing to /dashboard/call-history
    router.replace('/dashboard/call-history');
  }, [router]);

  return <CallHistoryPage />;
}
