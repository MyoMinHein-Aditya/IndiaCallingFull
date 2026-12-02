export interface CallListItem {
  id: string;
  organizationId: string;
  bolnaExecutionId?: string;
  recipientPhone: string;
  maskedPhone: string;
  callerPhone?: string;
  customerName?: string;
  direction: string;
  callType?: string;
  status: string;
  syncStatus: string;
  durationSeconds: number;
  billableSeconds: number;
  billableAmountInr: number;
  startTime?: string;
  endTime?: string;
  createdAt: string;
  agentId?: string;
  agentName: string;
  isSubagent: boolean;
  agentRole?: string;
  parentAgentId?: string;
  parentAgentName?: string;
  campaignId?: string;
  campaignName?: string;
  projectId?: string;
  projectName?: string;
  hasTranscript: boolean;
  hasRecording: boolean;
  summary?: string;
  terminationReason?: string;
  transferStatus?: string | null;
  transferDestination?: string | null;
}

export interface StructuredTurn {
  role: 'assistant' | 'user' | 'system';
  speaker: string;
  content: string;
  time?: string | null;
  sequenceId?: number;
}

export interface CallDetailView {
  id: string;
  organizationId: string;
  bolnaExecutionId?: string;
  recipientPhone: string;
  maskedPhone: string;
  callerPhone?: string;
  customerName?: string;
  direction: string;
  callType: string;
  status: string;
  syncStatus: string;
  startTime?: string;
  endTime?: string;
  durationSeconds: number;
  billableSeconds: number;
  billableAmountInr: number;
  terminationReason?: string;
  transferStatus?: string | null;
  transferDestination?: string | null;
  transferData?: any;
  hasRecording: boolean;
  recordingUrl?: string | null;
  hasTranscript: boolean;
  transcriptText?: string | null;
  transcriptTurns: StructuredTurn[];
  transcriptStatus: 'AVAILABLE' | 'PENDING' | 'UNAVAILABLE';
  lastSyncedAt?: string;
  summary?: string | null;
  sentiment?: string | null;
  intent?: string | null;
  safeProviderMetadata: {
    provider: string;
    carrier?: string | null;
    hangupReason?: string | null;
    hangupBy?: string | null;
    latency?: any;
    costCurrency?: string;
    providerCost?: number;
  };
  agent: {
    id?: string;
    name: string;
    isSubagent: boolean;
    agentRole?: string;
    parentAgentId?: string;
    parentAgentName?: string;
    primaryLanguage?: string;
    voiceId?: string;
  } | null;
  campaign: {
    id: string;
    name: string;
  } | null;
  project: {
    id: string;
    name: string;
  } | null;
  lead: {
    id: string;
    name: string;
    email?: string;
    status?: string;
  } | null;
}

export interface FilterOptions {
  agents: Array<{ id: string; name: string; isSubagent: boolean; role?: string }>;
  campaigns: Array<{ id: string; name: string }>;
  projects: Array<{ id: string; name: string }>;
}

export type TriState = 'ALL' | 'TRUE' | 'FALSE';
export type AgentType = 'ALL' | 'MAIN' | 'SUB';

export interface CallFilters {
  searchQuery: string;
  agentFilter: string;
  agentTypeFilter: AgentType;
  campaignFilter: string;
  projectFilter: string;
  statusFilter: string;
  syncStatusFilter: string;
  transferStatusFilter: string;
  transcriptFilter: TriState;
  recordingFilter: TriState;
  startDate: string;
  endDate: string;
}

export const EMPTY_FILTERS: CallFilters = {
  searchQuery: '',
  agentFilter: '',
  agentTypeFilter: 'ALL',
  campaignFilter: '',
  projectFilter: '',
  statusFilter: '',
  syncStatusFilter: '',
  transferStatusFilter: '',
  transcriptFilter: 'ALL',
  recordingFilter: 'ALL',
  startDate: '',
  endDate: '',
};
