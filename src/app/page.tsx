import Link from 'next/link';
import { ArrowRight, Bot, ShieldCheck, Zap, PhoneCall, Building2 } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#0A0A0A] text-[#F4F0EA] flex flex-col justify-between selection:bg-brand selection:text-black">
      {/* Navbar */}
      <header className="border-b border-zinc-800/80 px-6 py-4 flex items-center justify-between max-w-7xl mx-auto w-full">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-brand to-amber-500 flex items-center justify-center font-bold text-black shadow-lg shadow-brand/20">
            IC
          </div>
          <span className="font-bold text-base tracking-tight text-white">India Calling</span>
          <span className="text-[10px] font-bold uppercase tracking-wider bg-brand/10 text-brand px-2 py-0.5 rounded border border-brand/20">
            V2 Production
          </span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="text-xs font-semibold text-zinc-300 hover:text-white px-3 py-2 rounded-lg hover:bg-zinc-900 transition-colors"
          >
            Sign In
          </Link>
          <Link
            href="/register"
            className="text-xs font-semibold bg-brand hover:bg-brand-hover text-black px-4 py-2 rounded-lg transition-all shadow-md shadow-brand/20 flex items-center gap-1.5"
          >
            <span>Create Organization</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col items-center justify-center text-center px-4 max-w-4xl mx-auto py-20 relative">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand/10 border border-brand/20 text-brand text-xs font-medium mb-6">
          <Zap className="w-3.5 h-3.5" />
          <span>Universal Multi-Tenant AI Calling SaaS Platform</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white mb-6">
          Autonomous AI Voice Calling for <span className="text-brand">Every Industry</span>
        </h1>

        <p className="text-sm sm:text-base text-zinc-400 max-w-2xl mx-auto mb-10 leading-relaxed">
          Replace repetitive manual phone operations with configurable AI voice agents.
          Industry-agnostic architecture, tenant data isolation, sub-second latency, and verified financial settlement.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-4">
          <Link
            href="/register"
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-brand hover:bg-brand-hover text-black font-bold text-sm transition-all shadow-xl shadow-brand/25 flex items-center justify-center gap-2"
          >
            <span>Get Started — Create Organization</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/login"
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-200 font-semibold text-sm transition-all flex items-center justify-center gap-2"
          >
            <span>Sign In to Existing Tenant</span>
          </Link>
        </div>

        {/* Feature Highlights Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-20 text-left w-full">
          <div className="p-5 rounded-xl bg-[#121214] border border-zinc-800/80">
            <Bot className="w-5 h-5 text-brand mb-3" />
            <h3 className="text-sm font-semibold text-white mb-1">AI Agent Studio</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              7-section canonical configuration transformed and synchronized directly into external Bolna voice calling agents.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-[#121214] border border-zinc-800/80">
            <Building2 className="w-5 h-5 text-emerald-400 mb-3" />
            <h3 className="text-sm font-semibold text-white mb-1">Strict Multi-Tenancy</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Complete tenant isolation, granular RBAC (Owner, Admin, Manager, Operator, Viewer), and anti-IDOR server security.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-[#121214] border border-zinc-800/80">
            <PhoneCall className="w-5 h-5 text-blue-400 mb-3" />
            <h3 className="text-sm font-semibold text-white mb-1">Call Ledger & Billing</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              ₹3.50/min customer billing formula with decimal-safe financial ledgers and verified connected duration settlement.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-800/80 py-6 text-center text-xs text-zinc-500">
        <p>© 2026 India Calling AI. Production Multi-Tenant Platform.</p>
      </footer>
    </div>
  );
}
