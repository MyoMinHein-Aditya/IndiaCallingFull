import Link from 'next/link';
import { ArrowRight, Bot, ShieldCheck, Zap, PhoneCall, Building2 } from 'lucide-react';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#FAF7F2] text-stone-900 flex flex-col justify-between selection:bg-orange-100 selection:text-orange-900">
      {/* Navbar */}
      <header className="border-b border-[#EBE6DC] bg-white/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between w-full">
          <div className="flex items-center gap-3">
            <IndiaCallingLogo size="md" showBadge badgeText="ENTERPRISE" />
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-xs font-semibold text-stone-600 hover:text-stone-900 px-3.5 py-2 rounded-xl hover:bg-[#FAF7F2] transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="text-xs font-semibold bg-[#18181B] hover:bg-black text-white px-4 py-2.5 rounded-xl transition-all duration-150 active:scale-95 shadow-sm flex items-center gap-1.5"
            >
              <span>Create Workspace</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col items-center justify-center text-center px-4 max-w-4xl mx-auto py-20 relative">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFF2E5] border border-[#FFD8BF] text-[#C2410C] text-xs font-semibold mb-6">
          <Zap className="w-3.5 h-3.5 text-[#FF6A00]" />
          <span>Universal Multi-Tenant AI Calling Platform</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-stone-900 mb-6">
          Autonomous AI Voice Calling for <span className="text-[#FF6A00]">Every Industry</span>
        </h1>

        <p className="text-sm sm:text-base text-stone-600 max-w-2xl mx-auto mb-10 leading-relaxed">
          Replace repetitive manual phone operations with configurable AI voice agents.
          Industry-agnostic architecture, tenant data isolation, sub-second latency, and verified financial settlement.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-4">
          <Link
            href="/register"
            className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#18181B] hover:bg-black text-white font-bold text-sm transition-all duration-150 active:scale-95 shadow-md flex items-center justify-center gap-2"
          >
            <span>Get Started — Create Organization</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/login"
            className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-white hover:bg-stone-50 text-stone-800 border border-[#EBE6DC] font-semibold text-sm transition-all duration-150 active:scale-95 shadow-sm"
          >
            Sign In to Existing Portal
          </Link>
        </div>

        {/* Feature Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-20 text-left w-full">
          <div className="p-6 rounded-2xl bg-white border border-[#EBE6DC] shadow-sm hover:shadow-md transition-shadow">
            <div className="w-10 h-10 rounded-xl bg-[#FFF2E5] border border-[#FFD8BF] flex items-center justify-center mb-4">
              <Bot className="w-5 h-5 text-[#FF6A00]" />
            </div>
            <h3 className="text-sm font-semibold text-stone-900 mb-1">Outbound & Inbound</h3>
            <p className="text-xs text-stone-500 leading-relaxed">
              Dispatch dynamic AI voice agents with smart cadences, natural pacing, and multilingual responses.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white border border-[#EBE6DC] shadow-sm hover:shadow-md transition-shadow">
            <div className="w-10 h-10 rounded-xl bg-[#E8F8F0] border border-emerald-200 flex items-center justify-center mb-4">
              <ShieldCheck className="w-5 h-5 text-[#00B853]" />
            </div>
            <h3 className="text-sm font-semibold text-stone-900 mb-1">Telecom Compliance</h3>
            <p className="text-xs text-stone-500 leading-relaxed">
              TRAI calling window enforcement, DNC registry honoring, and strict customer consent verification.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white border border-[#EBE6DC] shadow-sm hover:shadow-md transition-shadow">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center mb-4">
              <Building2 className="w-5 h-5 text-amber-600" />
            </div>
            <h3 className="text-sm font-semibold text-stone-900 mb-1">Dedicated Tenant Workspaces</h3>
            <p className="text-xs text-stone-500 leading-relaxed">
              Clean organization isolation, granular role-based permissions, and localized INR prepaid billing.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#EBE6DC] bg-white py-6 px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between text-xs text-stone-500 gap-4">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-stone-700">IndiaCalling.ai</span>
            <span>—</span>
            <span>Enterprise Conversational Voice Architecture</span>
          </div>
          <div>© {new Date().getFullYear()} IndiaCalling.ai. All rights reserved.</div>
        </div>
      </footer>
    </div>
  );
}
