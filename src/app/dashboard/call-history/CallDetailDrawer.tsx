'use client';

import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  PhoneCall,
  PhoneForwarded,
  RefreshCw,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { Badge, Button, DetailPanelSkeleton, EmptyState, Tabs } from '@/components/ui';
import TranscriptChat from '@/components/calls/TranscriptChat';
import type { CallDetailView } from './callHistoryTypes';
import {
  StatusBadge,
  TransferBadge,
  formatDateTime,
  formatDuration,
  formatInr,
  maskDestination,
} from './callHistoryUi';

export type DetailTab = 'info' | 'transcript' | 'recording';

interface CallDetailDrawerProps {
  open: boolean;
  call: CallDetailView | null;
  loading: boolean;
  tab: DetailTab;
  onTabChange: (tab: DetailTab) => void;
  onClose: () => void;
  onSync: (callId: string) => void;
  syncingId: string | null;
  copiedId: string | null;
  onCopy: (text: string, id: string) => void;
}

function Section({
  title,
  icon,
  aside,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="py-5 first:pt-0 border-b border-[#EDE6D8] last:border-b-0">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h3 className="text-sm font-semibold text-[#17150F] flex items-center gap-2">
          {icon}
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  children,
  wide = false,
}: {
  label: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={wide ? 'col-span-2' : undefined}>
      <dt className="text-xs text-[#6E6556]">{label}</dt>
      <dd className="mt-0.5 text-sm text-[#17150F] break-words">{children}</dd>
    </div>
  );
}

function PendingNotice({
  title,
  body,
  onSync,
  syncing,
}: {
  title: string;
  body: string;
  onSync: () => void;
  syncing: boolean;
}) {
  return (
    <div className="px-6 py-8 text-center rounded-2xl bg-[#FFF7E6] border border-[#F2D9A6] space-y-2.5">
      <Clock className="w-6 h-6 text-[#B26A00] mx-auto" aria-hidden="true" />
      <h4 className="text-sm font-medium text-[#8F5300]">{title}</h4>
      <p className="text-xs text-[#8F5300]/90 max-w-sm mx-auto">{body}</p>
      <Button
        variant="primary"
        size="sm"
        onClick={onSync}
        loading={syncing}
        leftIcon={<RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />}
      >
        Sync now
      </Button>
    </div>
  );
}

export function CallDetailDrawer({
  open,
  call,
  loading,
  tab,
  onTabChange,
  onClose,
  onSync,
  syncingId,
  copiedId,
  onCopy,
}: CallDetailDrawerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => {
      previouslyFocused.current?.focus?.();
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  const isInbound = call?.direction === 'INBOUND';
  const syncing = Boolean(call && syncingId === call.id);
  const title = call?.customerName || call?.maskedPhone || 'Call details';

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] overflow-hidden bg-[#17150F]/40 motion-safe:backdrop-blur-[2px] flex justify-end"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="call-detail-title"
        className="w-full max-w-2xl bg-[#FFFDF8] h-full shadow-[0_24px_64px_-12px_rgba(23,21,15,0.28)] flex flex-col border-l border-[#E6DFD1] motion-safe:animate-ic-page-enter"
      >
        {/* Header */}
        <header className="px-5 sm:px-6 pt-5 pb-4 border-b border-[#E6DFD1] space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-[#6E6556] flex items-center gap-1.5">
                {isInbound ? (
                  <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {call ? (isInbound ? 'Inbound call' : 'Outbound call') : 'Call'}
                {call?.agent?.name && <span>with {call.agent.name}</span>}
              </p>
              <div className="flex items-center gap-2.5 flex-wrap mt-1">
                <h2
                  id="call-detail-title"
                  className="font-display text-2xl leading-tight text-[#17150F] truncate"
                >
                  {loading && !call ? 'Loading call' : title}
                </h2>
                {call && <StatusBadge status={call.status} />}
                {call && (
                  <TransferBadge
                    transferStatus={call.transferStatus}
                    dest={call.transferDestination}
                  />
                )}
              </div>
              {call?.customerName && (
                <p className="text-sm text-[#6E6556] tabular-nums mt-0.5">{call.maskedPhone}</p>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => call && onSync(call.id)}
                loading={syncing}
                disabled={loading || !call}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />}
                title="Fetch the latest status, transcript and recording from the provider"
              >
                Sync
              </Button>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                className="p-2 text-[#6E6556] hover:text-[#17150F] hover:bg-[#F5F1E8] rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                aria-label="Close call details"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {call && (
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px rounded-xl overflow-hidden border border-[#E6DFD1] bg-[#E6DFD1]">
              {[
                { label: 'Duration', value: formatDuration(call.durationSeconds) },
                { label: 'Started', value: formatDateTime(call.startTime) },
                { label: 'Charge', value: formatInr(call.billableAmountInr) },
                { label: 'Agent', value: call.agent?.name || 'Default agent' },
              ].map((item) => (
                <div key={item.label} className="bg-[#FAF7F0] px-3 py-2.5 min-w-0">
                  <dt className="text-[11px] text-[#6E6556]">{item.label}</dt>
                  <dd className="text-sm text-[#17150F] tabular-nums truncate mt-0.5">{item.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </header>

        <div className="px-5 sm:px-6 pt-1">
          <Tabs
            value={tab}
            onChange={(id) => onTabChange(id as DetailTab)}
            ariaLabel="Call detail sections"
            items={[
              { id: 'info', label: 'Overview', icon: <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" /> },
              { id: 'transcript', label: 'Transcript', icon: <FileText className="w-3.5 h-3.5" aria-hidden="true" /> },
              { id: 'recording', label: 'Recording', icon: <Volume2 className="w-3.5 h-3.5" aria-hidden="true" /> },
            ]}
          />
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5">
          {loading ? (
            <DetailPanelSkeleton />
          ) : !call ? (
            <EmptyState
              compact
              icon={<AlertCircle className="w-5 h-5" aria-hidden="true" />}
              title="We couldn't load this call"
              description="It may have been removed, or you may not have access. Close this panel and try again."
            />
          ) : (
            <>
              {tab === 'info' && (
                <div>
                  {(call.summary || call.sentiment || call.intent) && (
                    <Section
                      title="Summary"
                      icon={<Sparkles className="w-4 h-4 text-[#E65C00]" aria-hidden="true" />}
                      aside={
                        <div className="flex items-center gap-1.5">
                          {call.sentiment && <Badge variant="neutral">Sentiment: {call.sentiment}</Badge>}
                          {call.intent && <Badge variant="orange">Intent: {call.intent}</Badge>}
                        </div>
                      }
                    >
                      {call.summary ? (
                        <p className="text-sm text-[#17150F] leading-relaxed">{call.summary}</p>
                      ) : (
                        <p className="text-sm text-[#6E6556]">No written summary for this call.</p>
                      )}
                    </Section>
                  )}

                  <Section title="Agent and campaign">
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
                      <Field label="Agent">
                        {call.agent?.name || 'Default voice agent'}
                        {call.agent?.isSubagent && (
                          <span className="block text-xs text-[#6E6556] mt-0.5">
                            Sub-agent of {call.agent.parentAgentName || 'main agent'}
                          </span>
                        )}
                      </Field>
                      <Field label="Role">
                        {call.agent?.isSubagent
                          ? `Sub-agent, ${call.agent.agentRole || 'assistant'}`
                          : 'Main voice agent'}
                      </Field>
                      <Field label="Campaign">{call.campaign?.name || 'Direct call'}</Field>
                      <Field label="Project">{call.project?.name || 'Standard calling'}</Field>
                      {call.lead && (
                        <Field label="Lead" wide>
                          {call.lead.name}
                          {call.lead.status && (
                            <span className="ml-2 align-middle">
                              <Badge variant="neutral">{call.lead.status}</Badge>
                            </span>
                          )}
                        </Field>
                      )}
                    </dl>
                  </Section>

                  {(call.transferStatus ||
                    call.transferDestination ||
                    (call.safeProviderMetadata as any)?.transfer_call_data) && (
                    <Section
                      title="Live transfer"
                      icon={<PhoneForwarded className="w-4 h-4 text-[#6E6556]" aria-hidden="true" />}
                      aside={
                        <TransferBadge
                          transferStatus={call.transferStatus}
                          dest={call.transferDestination}
                        />
                      }
                    >
                      <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
                        <Field label="Transferred to">
                          <span className="tabular-nums">{maskDestination(call.transferDestination)}</span>
                        </Field>
                        <Field label="Handoff status">{call.transferStatus || 'NOT_REQUESTED'}</Field>
                        {call.transferData?.duration && (
                          <Field label="Talk time after transfer">
                            <span className="tabular-nums">{call.transferData.duration}s</span>
                          </Field>
                        )}
                        {call.transferData?.termination_reason && (
                          <Field label="Transfer ended because">
                            {call.transferData.termination_reason}
                          </Field>
                        )}
                        {call.transferData?.provider_call_id && (
                          <Field label="Provider call leg" wide>
                            <span className="text-xs tabular-nums">{call.transferData.provider_call_id}</span>
                          </Field>
                        )}
                      </dl>
                    </Section>
                  )}

                  <Section title="Timing and billing">
                    <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4">
                      <Field label="Started">
                        <span className="tabular-nums">{formatDateTime(call.startTime)}</span>
                      </Field>
                      <Field label="Ended">
                        <span className="tabular-nums">{formatDateTime(call.endTime)}</span>
                      </Field>
                      <Field label="Duration">
                        <span className="tabular-nums">{formatDuration(call.durationSeconds)}</span>
                      </Field>
                      <Field label="Billable seconds">
                        <span className="tabular-nums">{call.billableSeconds}s</span>
                      </Field>
                      <Field label="Usage charge">
                        <span className="tabular-nums font-medium">{formatInr(call.billableAmountInr)}</span>
                      </Field>
                      <Field label="Ended because">
                        {call.terminationReason || 'normal_clearing'}
                      </Field>
                    </dl>
                  </Section>

                  <Section title="Telephony">
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
                      <Field label="Customer number">
                        <span className="tabular-nums">{call.maskedPhone}</span>
                      </Field>
                      <Field label="Caller ID">
                        <span className="tabular-nums">{call.callerPhone || '+91-INDIACALLING'}</span>
                      </Field>
                      <Field label="Provider">{call.safeProviderMetadata.provider}</Field>
                      <Field label="Carrier">
                        {call.safeProviderMetadata.carrier || 'Standard telecom'}
                      </Field>
                      {call.safeProviderMetadata.hangupBy && (
                        <Field label="Disconnected by">{call.safeProviderMetadata.hangupBy}</Field>
                      )}
                      {call.lastSyncedAt && (
                        <Field label="Last synced">
                          <span className="tabular-nums">{formatDateTime(call.lastSyncedAt)}</span>
                        </Field>
                      )}
                      <Field label="Execution ID" wide>
                        <span className="flex items-center gap-2">
                          <code className="text-xs bg-[#FAF7F0] px-2 py-1 rounded-md border border-[#E6DFD1] text-[#17150F] break-all select-all">
                            {call.bolnaExecutionId || '—'}
                          </code>
                          {call.bolnaExecutionId && (
                            <button
                              type="button"
                              onClick={() => onCopy(call.bolnaExecutionId!, 'exec')}
                              className="p-1.5 text-[#6E6556] hover:text-[#17150F] hover:bg-[#F5F1E8] rounded-lg transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                              title="Copy execution ID"
                              aria-label={copiedId === 'exec' ? 'Execution ID copied' : 'Copy execution ID'}
                            >
                              {copiedId === 'exec' ? (
                                <Check className="w-3.5 h-3.5 text-[#138A4B]" aria-hidden="true" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          )}
                        </span>
                      </Field>
                    </dl>
                  </Section>
                </div>
              )}

              {tab === 'transcript' && (
                <div className="space-y-4">
                  {call.transcriptStatus === 'PENDING' ? (
                    <PendingNotice
                      title="The provider is still processing this transcript"
                      body="The call has ended and its transcript is being prepared. Sync to check again."
                      onSync={() => onSync(call.id)}
                      syncing={syncing}
                    />
                  ) : call.transcriptStatus === 'UNAVAILABLE' ? (
                    <div className="px-6 py-8 text-center rounded-2xl bg-[#FAF7F0] border border-dashed border-[#D6CCB9] space-y-2.5">
                      <AlertCircle className="w-6 h-6 text-[#A3998A] mx-auto" aria-hidden="true" />
                      <h4 className="text-sm font-medium text-[#17150F]">No transcript was captured</h4>
                      <p className="text-xs text-[#6E6556] max-w-sm mx-auto">
                        The call may have ended before anyone spoke. You can sync again to retry.
                      </p>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onSync(call.id)}
                        loading={syncing}
                        leftIcon={<RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />}
                      >
                        Retry sync
                      </Button>
                    </div>
                  ) : (
                    <TranscriptChat
                      transcriptText={call.transcriptText}
                      transcriptJson={call.transcriptTurns}
                      agentName={call.agent?.name || 'AI voice agent'}
                      customerName={call.customerName || 'Customer'}
                      maxHeight="max-h-[calc(100vh-360px)]"
                      showCopyButton={true}
                    />
                  )}
                </div>
              )}

              {tab === 'recording' && (
                <div className="space-y-4">
                  {call.hasRecording && call.recordingUrl ? (
                    <div className="rounded-2xl border border-[#E6DFD1] bg-[#FAF7F0] p-5 space-y-4">
                      <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-full bg-[#17150F] text-[#FFFDF8] flex items-center justify-center shrink-0">
                          <Volume2 className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="text-sm font-medium text-[#17150F]">Call recording</p>
                          <p className="text-xs text-[#6E6556] tabular-nums mt-0.5">
                            {formatDuration(call.durationSeconds)}
                          </p>
                        </div>
                      </div>

                      <audio
                        controls
                        preload="metadata"
                        className="w-full h-10 rounded-lg"
                        src={call.recordingUrl}
                        aria-label={`Recording of call with ${title}`}
                      >
                        Your browser does not support audio playback.
                      </audio>

                      <div className="pt-3 flex items-center justify-between gap-3 text-xs text-[#6E6556] border-t border-[#E6DFD1]">
                        <span>Hosted by the telephony provider</span>
                        <a
                          href={call.recordingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#E65C00] hover:text-[#C24D00] hover:underline"
                        >
                          Open in new tab
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  ) : call.status === 'IN_PROGRESS' || call.syncStatus === 'PENDING' ? (
                    <PendingNotice
                      title="The recording is still being prepared"
                      body="The provider is finalising the audio file. Sync to check again."
                      onSync={() => onSync(call.id)}
                      syncing={syncing}
                    />
                  ) : (
                    <EmptyState
                      compact
                      icon={<AlertCircle className="w-5 h-5" aria-hidden="true" />}
                      title="No recording for this call"
                      description="The provider did not keep a recording, or the call ended before audio connected."
                    />
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

export default CallDetailDrawer;
