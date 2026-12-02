'use client';

import React, { useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Button, Input, Select } from '@/components/ui';
import type { CallFilters, FilterOptions, AgentType, TriState } from './callHistoryTypes';

interface CallHistoryFiltersProps {
  filters: CallFilters;
  options: FilterOptions;
  /** Update one filter and reset to page 1. */
  onChange: <K extends keyof CallFilters>(key: K, value: CallFilters[K]) => void;
  /** Search text changes without refetching until submitted. */
  onSearchTextChange: (value: string) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
  onReset: () => void;
}

const FIELD_LABEL = 'block text-xs font-medium text-[#6E6556] mb-1';

export function CallHistoryFilters({
  filters,
  options,
  onChange,
  onSearchTextChange,
  onSearchSubmit,
  onReset,
}: CallHistoryFiltersProps) {
  const advancedActive = [
    filters.agentTypeFilter !== 'ALL',
    Boolean(filters.campaignFilter),
    Boolean(filters.projectFilter),
    Boolean(filters.transferStatusFilter),
    filters.transcriptFilter !== 'ALL',
    filters.recordingFilter !== 'ALL',
  ].filter(Boolean).length;

  const [showAdvanced, setShowAdvanced] = useState(advancedActive > 0);

  const anyActive =
    advancedActive > 0 ||
    Boolean(filters.searchQuery) ||
    Boolean(filters.agentFilter) ||
    Boolean(filters.statusFilter) ||
    Boolean(filters.syncStatusFilter) ||
    Boolean(filters.startDate) ||
    Boolean(filters.endDate);

  return (
    <section aria-label="Filter calls" className="space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-end gap-3">
        <form onSubmit={onSearchSubmit} className="flex-1 min-w-0" role="search">
          <label htmlFor="call-search" className={FIELD_LABEL}>
            Search
          </label>
          <Input
            id="call-search"
            type="search"
            placeholder="Phone number, customer name or execution ID"
            value={filters.searchQuery}
            onChange={(e) => onSearchTextChange(e.target.value)}
            leftIcon={<Search className="w-3.5 h-3.5" aria-hidden="true" />}
          />
        </form>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:flex gap-3 lg:items-end">
          <div className="lg:w-40">
            <label htmlFor="call-status" className={FIELD_LABEL}>
              Status
            </label>
            <Select
              id="call-status"
              value={filters.statusFilter}
              onChange={(e) => onChange('statusFilter', e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="COMPLETED">Completed</option>
              <option value="FAILED">Failed</option>
              <option value="BUSY">Busy</option>
              <option value="NO_ANSWER">No answer</option>
              <option value="IN_PROGRESS">In progress</option>
            </Select>
          </div>

          <div className="lg:w-48">
            <label htmlFor="call-agent" className={FIELD_LABEL}>
              Agent
            </label>
            <Select
              id="call-agent"
              value={filters.agentFilter}
              onChange={(e) => onChange('agentFilter', e.target.value)}
            >
              <option value="">All agents</option>
              {options.agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} {a.isSubagent ? `(sub-agent, ${a.role || 'assistant'})` : '(main)'}
                </option>
              ))}
            </Select>
          </div>

          <div className="lg:w-[150px]">
            <label htmlFor="call-from" className={FIELD_LABEL}>
              From
            </label>
            <Input
              id="call-from"
              type="date"
              value={filters.startDate}
              onChange={(e) => onChange('startDate', e.target.value)}
            />
          </div>

          <div className="lg:w-[150px]">
            <label htmlFor="call-to" className={FIELD_LABEL}>
              To
            </label>
            <Input
              id="call-to"
              type="date"
              value={filters.endDate}
              onChange={(e) => onChange('endDate', e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={showAdvanced ? 'secondary' : 'ghost'}
          size="sm"
          onClick={() => setShowAdvanced((v) => !v)}
          aria-expanded={showAdvanced}
          aria-controls="call-advanced-filters"
          leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />}
        >
          More filters
          {advancedActive > 0 && (
            <span className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#17150F] text-[#FFFDF8] text-[10px] tabular-nums">
              {advancedActive}
            </span>
          )}
        </Button>
        {anyActive && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onReset}
            leftIcon={<X className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            Clear filters
          </Button>
        )}
      </div>

      {showAdvanced && (
        <div
          id="call-advanced-filters"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 p-4 rounded-2xl border border-[#E6DFD1] bg-[#FAF7F0]"
        >
          <div>
            <label htmlFor="call-agent-type" className={FIELD_LABEL}>
              Agent type
            </label>
            <Select
              id="call-agent-type"
              value={filters.agentTypeFilter}
              onChange={(e) => onChange('agentTypeFilter', e.target.value as AgentType)}
            >
              <option value="ALL">All agent types</option>
              <option value="MAIN">Main agents only</option>
              <option value="SUB">Sub-agents only</option>
            </Select>
          </div>

          <div>
            <label htmlFor="call-campaign" className={FIELD_LABEL}>
              Campaign
            </label>
            <Select
              id="call-campaign"
              value={filters.campaignFilter}
              onChange={(e) => onChange('campaignFilter', e.target.value)}
            >
              <option value="">All campaigns</option>
              {options.campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label htmlFor="call-project" className={FIELD_LABEL}>
              Project
            </label>
            <Select
              id="call-project"
              value={filters.projectFilter}
              onChange={(e) => onChange('projectFilter', e.target.value)}
            >
              <option value="">All projects</option>
              {options.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label htmlFor="call-transfer" className={FIELD_LABEL}>
              Transfer
            </label>
            <Select
              id="call-transfer"
              value={filters.transferStatusFilter}
              onChange={(e) => onChange('transferStatusFilter', e.target.value)}
            >
              <option value="">All transfers</option>
              <option value="TRANSFERRED">Transferred</option>
              <option value="INITIATED">Transferring</option>
              <option value="REQUESTED">Requested</option>
              <option value="FAILED">Transfer failed</option>
              <option value="BUSY">Transfer busy</option>
              <option value="NO_ANSWER">Transfer unanswered</option>
            </Select>
          </div>

          <div>
            <label htmlFor="call-transcript" className={FIELD_LABEL}>
              Transcript
            </label>
            <Select
              id="call-transcript"
              value={filters.transcriptFilter}
              onChange={(e) => onChange('transcriptFilter', e.target.value as TriState)}
            >
              <option value="ALL">Any</option>
              <option value="TRUE">Available</option>
              <option value="FALSE">Missing</option>
            </Select>
          </div>

          <div>
            <label htmlFor="call-recording" className={FIELD_LABEL}>
              Recording
            </label>
            <Select
              id="call-recording"
              value={filters.recordingFilter}
              onChange={(e) => onChange('recordingFilter', e.target.value as TriState)}
            >
              <option value="ALL">Any</option>
              <option value="TRUE">Available</option>
              <option value="FALSE">Missing</option>
            </Select>
          </div>
        </div>
      )}
    </section>
  );
}

export default CallHistoryFilters;
