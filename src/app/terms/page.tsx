import Link from 'next/link';
import type { Metadata } from 'next';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';
import { Container } from '@/components/landing/Container';
import { LinkButton } from '@/components/landing/LinkButton';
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
    <div className="relative isolate min-h-screen bg-[#EFE9DC]">
      <header className="mb-6 border-b border-stone-300">
        <Container className="flex h-16 items-center justify-between">
          <Link href="/" aria-label="IndiaCalling.ai home" className="rounded-md">
            <IndiaCallingLogo size="sm" />
          </Link>
          <LinkButton href="/register" variant="outline">
            Create workspace
          </LinkButton>
        </Container>
      </header>
      <main className="mx-auto max-w-5xl px-4 pb-16 sm:px-8">
        <AuthProvider>
          <TermsAndConditionsPage />
        </AuthProvider>
      </main>
    </div>
  );
}
