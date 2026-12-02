import React from 'react';
import { CheckCircle2, PhoneCall } from 'lucide-react';
import { ArchitecturalScene } from './ArchitecturalScene';

/**
 * Hero visual: the architectural scene with three floating product panels.
 * Everything inside is an illustration with sample content and is labelled as such.
 * Entrance is staggered with the reduced-motion-safe `animate-ic-fade-up` utility.
 */

function delay(ms: number): React.CSSProperties {
  return { animationDelay: `${ms}ms` };
}

const WAVE = [38, 64, 46, 82, 58, 90, 52, 70, 40, 76, 60, 44, 68, 50];

function AgentPanel({ voice, model }: { voice: string; model: string }) {
  return (
    <div className="ic-float rounded-2xl p-4 w-full">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] text-[#6E6556]">Agent</p>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#138A4B]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#00C853]" aria-hidden="true" />
          Ready
        </span>
      </div>
      <p className="mt-1.5 text-sm font-semibold text-[#17150F]">Admissions follow-up</p>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[11px]">
        <div>
          <dt className="text-[#A3998A]">Languages</dt>
          <dd className="text-[#17150F]">Hindi, English</dd>
        </div>
        <div>
          <dt className="text-[#A3998A]">Voice</dt>
          <dd className="text-[#17150F]">{voice}</dd>
        </div>
        <div>
          <dt className="text-[#A3998A]">Direction</dt>
          <dd className="text-[#17150F]">Outbound</dd>
        </div>
        <div>
          <dt className="text-[#A3998A]">Model</dt>
          <dd className="text-[#17150F]">{model}</dd>
        </div>
      </dl>
    </div>
  );
}

function CallPanel() {
  return (
    <div className="ic-float rounded-[22px] p-4 sm:p-5 w-full">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0C0D11] text-[#FFFDF8]">
            <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#17150F] truncate">Rohan Mehta</p>
            <p className="text-[11px] text-[#6E6556] tabular-nums">+91 98XXXXXX21</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex h-5 items-end gap-[2px]" aria-hidden="true">
            {WAVE.slice(0, 7).map((h, i) => (
              <span
                key={i}
                className="w-[2px] rounded-full bg-[#FF6A00] animate-ic-voice-bar"
                style={{ height: `${h}%`, animationDelay: `${i * 110}ms` }}
              />
            ))}
          </span>
          <span className="text-[11px] font-medium text-[#17150F] tabular-nums">01:42</span>
        </div>
      </div>

      <ol className="mt-4 space-y-2.5 text-[12.5px] leading-relaxed" aria-label="Sample transcript">
        <li className="max-w-[88%] rounded-2xl rounded-tl-md bg-[#F5F1E8] px-3 py-2 text-[#17150F]">
          Namaste, I&apos;m an AI assistant from Sunrise Academy, calling about your enquiry.
        </li>
        <li className="ml-auto max-w-[80%] rounded-2xl rounded-tr-md border border-[#E6DFD1] bg-[#FFFDF8] px-3 py-2 text-[#17150F]">
          Haan, weekend batch ke baare mein batayiye.
        </li>
        <li className="max-w-[88%] rounded-2xl rounded-tl-md bg-[#F5F1E8] px-3 py-2 text-[#17150F]">
          The Saturday 10 AM batch has seats. Shall I book a counselling visit?
        </li>
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E6DFD1] pt-3 text-[11px]">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FCD9B6] bg-[#FFF4E8] px-2 py-0.5 font-medium text-[#C24D00]">
          Appointment requested
        </span>
        <span className="text-[#6E6556]">Syncs to leads and appointments</span>
      </div>
    </div>
  );
}

const CHECKS = [
  { label: 'Calling window', value: '10:00 to 19:00' },
  { label: 'Suppression list', value: 'Not listed' },
  { label: 'Consent', value: 'Granted' },
  { label: 'DLT registration', value: 'Registered' },
];

function CompliancePanel() {
  return (
    <div className="ic-float rounded-2xl p-4 w-full">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] text-[#6E6556]">Pre-call check</p>
        <span className="text-[11px] font-medium text-[#138A4B]">Eligible</span>
      </div>
      <ul className="mt-2.5 divide-y divide-[#E6DFD1]/80">
        {CHECKS.map((c) => (
          <li key={c.label} className="flex items-center justify-between gap-3 py-1.5 text-[12px]">
            <span className="flex items-center gap-2 text-[#17150F]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#138A4B]" aria-hidden="true" />
              {c.label}
            </span>
            <span className="text-[#6E6556] tabular-nums">{c.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HeroComposition({ voice, model }: { voice: string; model: string }) {
  return (
    <figure
      className="relative overflow-hidden rounded-[28px] border border-[#E6DFD1] bg-[#EDE6D8] shadow-[0_40px_80px_-48px_rgba(60,45,20,0.45)] animate-ic-fade-up"
      style={delay(280)}
      aria-labelledby="hero-figure-caption"
    >
      <ArchitecturalScene uid="hero-scene" className="absolute inset-0 h-full w-full" />

      <div className="relative flex flex-col gap-3 p-4 pt-40 pb-16 sm:p-6 sm:pt-48 sm:pb-16 md:block md:h-[620px] md:p-0">
        <div
          className="w-full max-w-[300px] md:absolute md:left-[5%] md:top-[6%] md:w-[240px] animate-ic-fade-up"
          style={delay(640)}
        >
          <AgentPanel voice={voice} model={model} />
        </div>
        <div
          className="w-full max-w-[360px] self-end md:absolute md:right-[5%] md:top-[13%] md:w-[300px] xl:right-[4%] animate-ic-fade-up"
          style={delay(800)}
        >
          <CallPanel />
        </div>
        <div
          className="w-full max-w-[300px] md:absolute md:left-[5%] md:bottom-[6%] md:w-[252px] animate-ic-fade-up"
          style={delay(960)}
        >
          <CompliancePanel />
        </div>
      </div>

      <figcaption
        id="hero-figure-caption"
        className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-4 sm:bottom-4 rounded-full bg-[#FFFDF8]/80 px-3 py-1.5 text-center text-[11px] text-[#6E6556] backdrop-blur-sm border border-[#E6DFD1]/80"
      >
        Illustration with sample data. Names and conversation are examples, not live metrics.
      </figcaption>
    </figure>
  );
}

export default HeroComposition;
