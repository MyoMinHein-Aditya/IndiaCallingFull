import Link from 'next/link';
import { Bot, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#FAF7F2] text-stone-900 flex flex-col items-center justify-center p-6 text-center select-none">
      <div className="w-16 h-16 rounded-2xl bg-[#FFF2E5] border border-[#FFD8BF] flex items-center justify-center text-[#FF6A00] mb-6 shadow-sm">
        <Bot className="w-8 h-8" />
      </div>

      <div className="text-4xl font-black text-stone-900 tracking-tight mb-2 font-mono">
        404
      </div>
      <h1 className="text-xl font-bold text-stone-900 mb-2">
        Page Not Found
      </h1>
      <p className="text-xs text-stone-600 max-w-sm mb-6">
        The requested voice calling route, resource, or campaign page does not exist or has been moved.
      </p>

      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-xl bg-[#FF6A00] hover:bg-[#E55F00] text-white shadow-sm shadow-orange-500/20 transition-all duration-150 active:scale-95"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Return to Dashboard
      </Link>
    </div>
  );
}
