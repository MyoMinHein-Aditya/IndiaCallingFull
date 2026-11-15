import Link from 'next/link';
import { Bot, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#0E0E10] text-zinc-200 flex flex-col items-center justify-center p-6 text-center select-none">
      <div className="w-14 h-14 rounded-2xl bg-brand/10 border border-brand/20 flex items-center justify-center text-brand mb-6 shadow-xl shadow-brand/10">
        <Bot className="w-8 h-8" />
      </div>

      <div className="text-4xl font-black text-white tracking-tight mb-2 font-mono">
        404
      </div>
      <h1 className="text-lg font-semibold text-zinc-200 mb-2">
        Page Not Found
      </h1>
      <p className="text-xs text-zinc-400 max-w-sm mb-6">
        The requested voice calling route, resource, or campaign page does not exist or has been moved.
      </p>

      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-brand hover:bg-amber-400 text-black shadow-lg shadow-brand/20 transition-all"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Return to Dashboard
      </Link>
    </div>
  );
}
