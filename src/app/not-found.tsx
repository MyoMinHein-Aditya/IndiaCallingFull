import { LinkButton } from '@/components/landing/LinkButton';
import { StatusLayout } from '@/components/landing/StatusLayout';

export default function NotFound() {
  return (
    <StatusLayout>
      <p className="text-[13px] text-stone-500">Error 404</p>
      <h1 className="mt-4 font-poster text-[34px] font-semibold leading-[1.05] tracking-tight [font-stretch:125%] sm:text-[52px]">
        This page isn&apos;t here.
      </h1>
      <p className="mt-5 max-w-md text-[15px] leading-relaxed text-stone-600">
        The link may be old, or the page may have moved. Head back to your workspace or start from the home page.
      </p>
      <div className="mt-9 flex flex-wrap gap-3">
        <LinkButton href="/dashboard" size="lg">
          Go to dashboard
        </LinkButton>
        <LinkButton href="/" size="lg" variant="outline">
          Back to home
        </LinkButton>
      </div>
    </StatusLayout>
  );
}
