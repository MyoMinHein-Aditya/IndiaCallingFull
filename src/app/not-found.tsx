import Link from 'next/link';
import { Bot, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F4F4F5] text-[#18181B] flex flex-col items-center justify-center p-6 text-center">
      <div className="w-full max-w-md bg-white border border-[#E4E4E7] rounded-2xl p-8 shadow-[0_1px_3px_rgba(24,24,27,0.06)]">
        <div className="mx-auto w-12 h-12 rounded-xl bg-[#18181B] text-[#EA580C] flex items-center justify-center mb-5 shadow-[0_1px_2px_rgba(24,24,27,0.08)]">
          <Bot className="w-6 h-6" aria-hidden="true" />
        </div>

        <div className="text-4xl font-bold text-[#18181B] tracking-tight mb-2 font-mono">
          404
        </div>
        <h1 className="text-lg font-semibold text-[#18181B] mb-2">
          Page Not Found
        </h1>
        <p className="text-sm text-[#71717A] leading-relaxed mb-6">
          The requested voice calling route, resource, or campaign page does not exist or has been moved.
        </p>

        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-[10px] bg-[#EA580C] hover:bg-[#C2410C] text-white shadow-[0_1px_2px_rgba(24,24,27,0.08)] transition-colors duration-150"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Return to Dashboard
        </Link>
      </div>
    </div>
  );
}
