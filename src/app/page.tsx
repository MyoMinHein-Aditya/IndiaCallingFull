import Link from 'next/link';
import { ArrowRight, Bot, ShieldCheck, Zap, PhoneCall, Building2 } from 'lucide-react';
import { IndiaCallingLogo } from '@/components/ui/IndiaCallingLogo';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-transparent text-slate-900 flex flex-col justify-between selection:bg-[#FF6A00]/20 selection:text-slate-900 overflow-x-hidden">
      {/* Navbar */}
      <header className="border-b border-[#EFEAE2]/80 bg-white/70 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between w-full">
          <div className="flex items-center gap-3">
            <IndiaCallingLogo size="md" showBadge badgeText="ENTERPRISE" />
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-xs font-semibold text-neutral-700 hover:text-black px-3.5 py-2 rounded-full hover:bg-neutral-100 transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="text-xs font-semibold bg-[#121214] hover:bg-black text-white px-4 py-2 rounded-full transition-all duration-150 active:scale-95 shadow-xs flex items-center gap-1.5"
            >
              <span>Create Workspace</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col items-center justify-center text-center px-4 max-w-4xl mx-auto py-20 relative">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-neutral-200 text-neutral-900 text-xs font-semibold mb-6 shadow-xs">
          <Zap className="w-3.5 h-3.5 text-[#FF6A00]" />
          <span>Universal Multi-Tenant AI Calling Platform</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-neutral-900 mb-6">
          Autonomous AI Voice Calling for <span className="text-[#FF6A00]">Every Industry</span>
        </h1>

        <p className="text-sm sm:text-base text-neutral-600 max-w-2xl mx-auto mb-10 leading-relaxed font-normal">
          Replace repetitive manual phone operations with configurable AI voice agents.
          Industry-agnostic architecture, tenant data isolation, sub-second latency, and verified financial settlement.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-4">
          <Link
            href="/register"
            className="w-full sm:w-auto px-6 py-3.5 rounded-full bg-[#121214] hover:bg-black text-white font-bold text-xs sm:text-sm transition-all duration-150 active:scale-95 shadow-md flex items-center justify-center gap-2"
          >
            <span>Get Started — Create Organization</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/login"
            className="w-full sm:w-auto px-6 py-3.5 rounded-full bg-white hover:bg-neutral-50 text-neutral-900 border border-neutral-200 font-semibold text-xs sm:text-sm transition-all duration-150 active:scale-95 shadow-xs"
          >
            Sign In to Existing Portal
          </Link>
        </div>

        {/* Feature Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-20 text-left w-full">
          <div className="p-6 rounded-3xl bg-white border border-neutral-200/90 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-10 h-10 rounded-2xl bg-neutral-100 border border-neutral-200 flex items-center justify-center mb-4 text-[#FF6A00]">
              <Bot className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-neutral-900 mb-1">Outbound &amp; Inbound</h3>
            <p className="text-xs text-neutral-500 leading-relaxed font-medium">
              Dispatch dynamic AI voice agents with smart cadences, natural pacing, and multilingual responses.
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-white border border-neutral-200/90 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-10 h-10 rounded-2xl bg-neutral-100 border border-neutral-200 flex items-center justify-center mb-4 text-[#16A34A]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-neutral-900 mb-1">Telecom Compliance</h3>
            <p className="text-xs text-neutral-500 leading-relaxed font-medium">
              TRAI calling window enforcement, DNC registry honoring, and strict customer consent verification.
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-white border border-neutral-200/90 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-10 h-10 rounded-2xl bg-neutral-100 border border-neutral-200 flex items-center justify-center mb-4 text-neutral-800">
              <Building2 className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-neutral-900 mb-1">Dedicated Tenant Workspaces</h3>
            <p className="text-xs text-neutral-500 leading-relaxed font-medium">
              Clean organization isolation, granular role-based permissions, and localized INR prepaid billing.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-neutral-200/80 bg-white py-6 px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between text-xs text-neutral-500 gap-4">
          <div className="flex items-center gap-2">
            <span className="font-bold text-neutral-900">IndiaCalling.ai</span>
            <span>—</span>
            <span>Enterprise Conversational Voice Architecture</span>
          </div>
          <div>© {new Date().getFullYear()} IndiaCalling.ai. All rights reserved.</div>
        </div>
      </footer>
    </div>
  );
}
