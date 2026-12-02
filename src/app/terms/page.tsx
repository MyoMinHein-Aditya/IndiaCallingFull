import Link from 'next/link';
import type { Metadata } from 'next';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';
import TermsAndConditionsPage from '../dashboard/terms/page';

export const metadata: Metadata = {
  title: 'Terms of Service | IndiaCalling.ai',
};

/**
 * Public copy of the Terms of Service so signed-out visitors (landing footer,
 * registration form) can read them. Signed-in users still see the same page at
 * /dashboard/terms inside the workspace.
 */
export default function PublicTermsPage() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5 sm:px-8">
        <Link href="/" aria-label="IndiaCalling.ai home">
          <IndiaCallingLogo size="sm" />
        </Link>
        <Link href="/register" className="text-sm font-medium text-[#C24D00] hover:text-[#96400A]">
          Create workspace
        </Link>
      </header>
      <main className="mx-auto max-w-5xl px-4 pb-16 sm:px-8">
        <AuthProvider>
          <TermsAndConditionsPage />
        </AuthProvider>
      </main>
    </div>
  );
}
