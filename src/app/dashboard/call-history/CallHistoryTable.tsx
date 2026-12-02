'use client';

import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  FileText,
  PhoneCall,
  RefreshCw,
  Volume2,
} from 'lucide-react';
import { Button, EmptyState, TableSkeleton } from '@/components/ui';
import type { CallListItem } from './callHistoryTypes';
import {
  StatusBadge,
  SyncBadge,
  TransferBadge,
  formatDateTime,
  formatDuration,
  formatInr,
} from './callHistoryUi';

interface CallHistoryTableProps {
  calls: CallListItem[];
  loading: boolean;
  totalCalls: number;
  page: number;
  pageSize: number;
  syncingId: string | null;
  hasActiveFilters: boolean;
  onOpen: (callId: string) => void;
  onSync: (callId: string) => void;
  onResetFilters: () => void;
  onNewCall: () => void;
  onPageChange: (page: number) => void;
}

function DirectionIcon({ direction }: { direction: string }) {
  const inbound = direction === 'INBOUND';
  const Icon = inbound ? ArrowDownLeft : ArrowUpRight;
  return (
    <span title={inbound ? 'Inbound call' : 'Outbound call'} className="inline-flex shrink-0">
      <Icon className="w-3.5 h-3.5 text-[#A3998A]" aria-hidden="true" />
      <span className="sr-only">{inbound ? 'Inbound' : 'Outbound'}</span>
    </span>
  );
}

function MediaIndicators({ call }: { call: CallListItem }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span
        className={call.hasTranscript ? 'text-[#17150F]' : 'text-[#D6CCB9]'}
        title={call.hasTranscript ? 'Transcript available' : 'No transcript'}
      >
        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="sr-only">{call.hasTranscript ? 'Transcript available' : 'No transcript'}</span>
      </span>
      <span
        className={call.hasRecording ? 'text-[#17150F]' : 'text-[#D6CCB9]'}
        title={call.hasRecording ? 'Recording available' : 'No recording'}
      >
        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="sr-only">{call.hasRecording ? 'Recording available' : 'No recording'}</span>
      </span>
    </span>
  );
}

export function CallHistoryTable({
  calls,
  loading,
  totalCalls,
  page,
  pageSize,
  syncingId,
  hasActiveFilters,
  onOpen,
  onSync,
  onResetFilters,
  onNewCall,
  onPageChange,
}: CallHistoryTableProps) {
  const totalPages = Math.ceil(totalCalls / pageSize) || 1;
  const from = totalCalls === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, totalCalls);

  return (
    <div className="bg-[#FFFDF8] border border-[#E6DFD1] rounded-2xl overflow-hidden">
      {loading ? (
        <div className="p-4">
          <TableSkeleton rows={8} cols={7} />
        </div>
      ) : calls.length === 0 ? (
        <EmptyState
          className="border-0 rounded-none"
          icon={<PhoneCall className="w-5 h-5" aria-hidden="true" />}
          title={hasActiveFilters ? 'No calls match these filters' : 'No calls yet'}
          description={
            hasActiveFilters
              ? 'Try a wider date range or clear some filters.'
              : 'Calls placed by your agents, from campaigns or one at a time, are logged here with transcripts and recordings.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="outline" size="sm" onClick={onResetFilters}>
                Clear filters
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={onNewCall}
                leftIcon={<PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Place a call
              </Button>
            )
          }
        />
      ) : (
        <>
          {/* Mobile list */}
          <ul className="md:hidden divide-y divide-[#EDE6D8]">
            {calls.map((call) => (
              <li key={call.id}>
                <button
                  type="button"
                  onClick={() => onOpen(call.id)}
                  className="w-full text-left px-4 py-3.5 space-y-2 hover:bg-[#FAF7F0] transition-colors focus-visible:outline-none focus-visible:bg-[#FAF7F0] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#E65C00]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-medium text-[#17150F] truncate">
                          {call.customerName || call.maskedPhone}
                        </span>
                        <DirectionIcon direction={call.direction} />
                      </div>
                      {call.customerName && (
                        <div className="text-xs text-[#6E6556] tabular-nums">{call.maskedPhone}</div>
                      )}
                    </div>
                    <StatusBadge status={call.status} />
                  </div>
                  <div className="flex items-center justify-between gap-3 text-xs text-[#6E6556]">
                    <span className="truncate">
                      {call.agentName}
                      {call.campaignName ? `, ${call.campaignName}` : ''}
                    </span>
                    <span className="tabular-nums text-[#17150F] shrink-0">
                      {formatDuration(call.durationSeconds)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-[#A3998A] tabular-nums">
                      {formatDateTime(call.startTime || call.createdAt)}
                    </span>
                    <span className="flex items-center gap-2">
                      <MediaIndicators call={call} />
                      <SyncBadge syncStatus={call.syncStatus} />
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>

          {/* Desktop table */}
          <div
            className="hidden md:block overflow-auto max-h-[calc(100vh-280px)] min-h-[320px]"
            role="region"
            aria-label="Call history"
            tabIndex={0}
          >
            <table className="w-full min-w-[960px] text-left text-sm text-[#17150F]">
              <thead className="sticky top-0 z-10 bg-[#FAF7F0] shadow-[inset_0_-1px_0_#E6DFD1]">
                <tr className="text-xs text-[#6E6556]">
                  <th scope="col" className="py-3 pl-5 pr-3 font-medium">Contact</th>
                  <th scope="col" className="py-3 px-3 font-medium">Agent</th>
                  <th scope="col" className="py-3 px-3 font-medium">Campaign</th>
                  <th scope="col" className="py-3 px-3 font-medium">Status</th>
                  <th scope="col" className="py-3 px-3 font-medium text-right">Duration</th>
                  <th scope="col" className="py-3 px-3 font-medium">Started</th>
                  <th scope="col" className="py-3 px-3 font-medium">Media</th>
                  <th scope="col" className="py-3 pl-3 pr-5 font-medium text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDE6D8]">
                {calls.map((call) => (
                  <tr
                    key={call.id}
                    onClick={() => onOpen(call.id)}
                    className="hover:bg-[#FAF7F0] cursor-pointer transition-colors group"
                  >
                    <td className="py-3.5 pl-5 pr-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-[#17150F] truncate max-w-[180px]">
                          {call.customerName || call.maskedPhone}
                        </span>
                        <DirectionIcon direction={call.direction} />
                      </div>
                      {call.customerName && (
                        <div className="text-xs text-[#6E6556] tabular-nums mt-0.5">
                          {call.maskedPhone}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="truncate max-w-[170px]">{call.agentName}</div>
                      <div className="text-xs text-[#6E6556] mt-0.5 truncate max-w-[170px]">
                        {call.isSubagent
                          ? `Sub-agent${call.agentRole ? `, ${call.agentRole}` : ''}`
                          : 'Main agent'}
                      </div>
                    </td>

                    <td className="py-3.5 px-3">
                      {call.campaignName ? (
                        <div className="truncate max-w-[170px]">{call.campaignName}</div>
                      ) : (
                        <div className="text-[#A3998A]">Direct call</div>
                      )}
                      {call.projectName && call.projectName !== 'Direct' && (
                        <div className="text-xs text-[#6E6556] mt-0.5 truncate max-w-[170px]">
                          {call.projectName}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex flex-col gap-1 items-start">
                        <StatusBadge status={call.status} />
                        <TransferBadge
                          transferStatus={call.transferStatus}
                          dest={call.transferDestination}
                        />
                      </div>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap text-right tabular-nums">
                      <div>{formatDuration(call.durationSeconds)}</div>
                      <div className="text-xs text-[#6E6556] mt-0.5">
                        {formatInr(call.billableAmountInr)}
                      </div>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap text-xs text-[#6E6556] tabular-nums">
                      {formatDateTime(call.startTime || call.createdAt)}
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <MediaIndicators call={call} />
                        <SyncBadge syncStatus={call.syncStatus} />
                      </div>
                    </td>

                    <td
                      className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onSync(call.id)}
                          disabled={syncingId === call.id}
                          title="Sync with provider"
                          aria-label={`Sync call with ${call.customerName || call.maskedPhone} from provider`}
                          className="p-1.5 rounded-lg text-[#6E6556] hover:text-[#17150F] hover:bg-[#EDE6D8]/60 disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E65C00]"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${
                              syncingId === call.id ? 'motion-safe:animate-spin text-[#E65C00]' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onOpen(call.id)}
                          className="h-7 px-2.5"
                          aria-label={`View call with ${call.customerName || call.maskedPhone}`}
                        >
                          View
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Pagination */}
      <nav
        aria-label="Pagination"
        className="px-4 sm:px-5 py-3 border-t border-[#E6DFD1] bg-[#FAF7F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#6E6556]"
      >
        <p className="tabular-nums">
          {totalCalls === 0 ? (
            'No calls'
          ) : (
            <>
              Showing <span className="font-medium text-[#17150F]">{from}</span> to{' '}
              <span className="font-medium text-[#17150F]">{to}</span> of{' '}
              <span className="font-medium text-[#17150F]">{totalCalls.toLocaleString('en-IN')}</span>{' '}
              calls
            </>
          )}
        </p>

        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(Math.max(page - 1, 1))}
            disabled={page <= 1 || loading}
            leftIcon={<ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            Previous
          </Button>
          <span className="px-2 tabular-nums text-[#17150F]" aria-current="page">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(Math.min(page + 1, totalPages))}
            disabled={page >= totalPages || loading}
            rightIcon={<ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            Next
          </Button>
        </div>
      </nav>
    </div>
  );
}

export default CallHistoryTable;
