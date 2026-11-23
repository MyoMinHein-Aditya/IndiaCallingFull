/**
 * India Calling — Centralized Call History Service
 *
 * Provides organization-scoped call queries, server-side pagination,
 * rich filtering (Main vs Sub-Agents, campaigns, projects, status, media availability),
 * detailed transcript/recording views, and direct Bolna API synchronization.
 */

import { db } from '../db/db';
import { telecomCompliance } from '../compliance/telecomCompliance';
import { callSyncService } from './callSyncService';

export interface CallHistoryFilter {
  search?: string;
  agentId?: string;
  agentType?: 'ALL' | 'MAIN' | 'SUB';
  campaignId?: string;
  projectId?: string;
  status?: string;
  syncStatus?: string;
  transferStatus?: string;
  hasTranscript?: boolean;
  hasRecording?: boolean;
  startDate?: string;
  endDate?: string;
  limit?: number;
  offset?: number;
}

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
  qualificationStatus: string;
  extractionData: Record<string, any>;
  missingFields: string[];
  aiAnalysis?: {
    comprehensiveParagraph: string;
    classification: 'HOT' | 'WARM' | 'COLD' | 'INSUFFICIENT INFORMATION';
    classificationReasoning: string;
    sentiment: string;
    sentimentReasoning: string;
    detectedIntent: string;
    recommendedNextAction: string;
    analyzedAt?: string;
    status: string;
  } | null;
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

export class CallHistoryService {
  /**
   * Lists calls for the given organization with server-side filtering and pagination.
   */
  async listCalls(
    organizationId: string,
    filters: CallHistoryFilter = {}
  ): Promise<{
    calls: CallListItem[];
    total: number;
    limit: number;
    offset: number;
  }> {
    const limit = Math.min(Math.max(Number(filters.limit) || 20, 1), 100);
    const offset = Math.max(Number(filters.offset) || 0, 0);

    const whereParts: string[] = ['cr.organization_id = $1'];
    const params: any[] = [organizationId];

    // Filter by specific Agent
    if (filters.agentId && filters.agentId.trim()) {
      params.push(filters.agentId.trim());
      whereParts.push(`cr.agent_id = $${params.length}`);
    }

    // Filter by Agent Type (Main vs Sub-agent)
    if (filters.agentType === 'MAIN') {
      whereParts.push(`(a.is_subagent = FALSE OR a.is_subagent IS NULL)`);
    } else if (filters.agentType === 'SUB') {
      whereParts.push(`a.is_subagent = TRUE`);
    }

    // Filter by Campaign
    if (filters.campaignId && filters.campaignId.trim()) {
      params.push(filters.campaignId.trim());
      whereParts.push(`cr.campaign_id = $${params.length}`);
    }

    // Filter by Project (either directly on call_records or through its campaign)
    if (filters.projectId && filters.projectId.trim()) {
      params.push(filters.projectId.trim());
      whereParts.push(`(cr.project_id = $${params.length} OR cp.project_id = $${params.length})`);
    }

    // Filter by Status
    if (filters.status && filters.status.trim() && filters.status !== 'ALL') {
      params.push(filters.status.trim().toUpperCase());
      whereParts.push(`cr.status = $${params.length}`);
    }

    // Filter by Sync Status
    if (filters.syncStatus && filters.syncStatus.trim() && filters.syncStatus !== 'ALL') {
      params.push(filters.syncStatus.trim().toUpperCase());
      whereParts.push(`cr.sync_status = $${params.length}`);
    }

    // Filter by Transfer Status
    if (filters.transferStatus && filters.transferStatus.trim() && filters.transferStatus !== 'ALL') {
      params.push(filters.transferStatus.trim().toUpperCase());
      whereParts.push(`cr.transfer_status = $${params.length}`);
    }

    // Date Range Filters
    if (filters.startDate) {
      params.push(new Date(filters.startDate).toISOString());
      whereParts.push(`cr.created_at >= $${params.length}`);
    }
    if (filters.endDate) {
      const endDateTime = filters.endDate.includes('T')
        ? new Date(filters.endDate)
        : new Date(`${filters.endDate}T23:59:59.999Z`);
      params.push(endDateTime.toISOString());
      whereParts.push(`cr.created_at <= $${params.length}`);
    }

    // Transcript availability filter
    if (typeof filters.hasTranscript === 'boolean') {
      if (filters.hasTranscript) {
        whereParts.push(`(cr.transcript_text IS NOT NULL AND LENGTH(TRIM(cr.transcript_text)) > 0)`);
      } else {
        whereParts.push(`(cr.transcript_text IS NULL OR LENGTH(TRIM(cr.transcript_text)) = 0)`);
      }
    }

    // Recording availability filter
    if (typeof filters.hasRecording === 'boolean') {
      if (filters.hasRecording) {
        whereParts.push(`(cr.recording_url IS NOT NULL AND LENGTH(TRIM(cr.recording_url)) > 0)`);
      } else {
        whereParts.push(`(cr.recording_url IS NULL OR LENGTH(TRIM(cr.recording_url)) = 0)`);
      }
    }

    // Search query (phone, customer name, bolna execution ID)
    if (filters.search && filters.search.trim()) {
      const term = `%${filters.search.trim()}%`;
      params.push(term);
      const searchParamIdx = params.length;
      whereParts.push(`(
        cr.recipient_phone ILIKE $${searchParamIdx} OR
        cr.bolna_execution_id ILIKE $${searchParamIdx} OR
        l.full_name ILIKE $${searchParamIdx} OR
        a.name ILIKE $${searchParamIdx} OR
        cp.name ILIKE $${searchParamIdx}
      )`);
    }

    const whereClause = whereParts.join(' AND ');

    // Count query
    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM public.call_records cr
      LEFT JOIN public.agents a ON cr.agent_id = a.id
      LEFT JOIN public.leads l ON cr.lead_id = l.id
      LEFT JOIN public.campaigns cp ON cr.campaign_id = cp.id
      LEFT JOIN public.projects p ON (cr.project_id = p.id OR (cr.project_id IS NULL AND cp.project_id = p.id))
      WHERE ${whereClause};
    `;

    // Data query with rich relational information
    const dataQuery = `
      SELECT 
        cr.id,
        cr.organization_id,
        cr.bolna_execution_id,
        cr.recipient_phone,
        cr.caller_phone,
        cr.direction,
        cr.call_type,
        cr.status,
        cr.sync_status,
        cr.duration_seconds,
        cr.billable_seconds,
        cr.billable_amount_inr,
        cr.start_time,
        cr.end_time,
        cr.created_at,
        cr.recording_url,
        cr.transcript_text,
        cr.transcript_json,
        cr.summary,
        cr.termination_reason,
        cr.transfer_status,
        cr.transfer_destination,
        cr.agent_id,
        COALESCE(a.name, 'Default Voice Agent') AS agent_name,
        COALESCE(a.is_subagent, FALSE) AS is_subagent,
        a.agent_role,
        a.parent_agent_id,
        pa.name AS parent_agent_name,
        cr.campaign_id,
        cp.name AS campaign_name,
        COALESCE(cr.project_id, cp.project_id) AS project_id,
        COALESCE(p.name, 'Direct') AS project_name,
        l.full_name AS customer_name
      FROM public.call_records cr
      LEFT JOIN public.agents a ON cr.agent_id = a.id
      LEFT JOIN public.agents pa ON a.parent_agent_id = pa.id
      LEFT JOIN public.leads l ON cr.lead_id = l.id
      LEFT JOIN public.campaigns cp ON cr.campaign_id = cp.id
      LEFT JOIN public.projects p ON (cr.project_id = p.id OR (cr.project_id IS NULL AND cp.project_id = p.id))
      WHERE ${whereClause}
      ORDER BY cr.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2};
    `;

    const [countRes, dataRes] = await Promise.all([
      db.query(countQuery, params),
      db.query(dataQuery, [...params, limit, offset]),
    ]);

    const total = countRes.rows[0]?.total || 0;

    const calls: CallListItem[] = dataRes.rows.map((row) => {
      const hasRecording = Boolean(row.recording_url && row.recording_url.trim().length > 0);
      const hasTranscript = Boolean(
        (row.transcript_text && row.transcript_text.trim().length > 0) ||
        (Array.isArray(row.transcript_json) && row.transcript_json.length > 0)
      );

      return {
        id: row.id,
        organizationId: row.organization_id,
        bolnaExecutionId: row.bolna_execution_id || undefined,
        recipientPhone: row.recipient_phone,
        maskedPhone: telecomCompliance.maskPhone(row.recipient_phone),
        callerPhone: row.caller_phone || undefined,
        customerName: row.customer_name || undefined,
        direction: row.direction || 'OUTBOUND',
        callType: row.call_type || 'OUTBOUND',
        status: (row.status || 'INITIATED').toUpperCase(),
        syncStatus: (row.sync_status || 'PENDING').toUpperCase(),
        durationSeconds: Number(row.duration_seconds || 0),
        billableSeconds: Number(row.billable_seconds || 0),
        billableAmountInr: parseFloat(row.billable_amount_inr || '0'),
        startTime: row.start_time ? new Date(row.start_time).toISOString() : undefined,
        endTime: row.end_time ? new Date(row.end_time).toISOString() : undefined,
        createdAt: new Date(row.created_at).toISOString(),
        agentId: row.agent_id || undefined,
        agentName: row.agent_name,
        isSubagent: Boolean(row.is_subagent),
        agentRole: row.agent_role || undefined,
        parentAgentId: row.parent_agent_id || undefined,
        parentAgentName: row.parent_agent_name || undefined,
        campaignId: row.campaign_id || undefined,
        campaignName: row.campaign_name || undefined,
        projectId: row.project_id || undefined,
        projectName: row.project_name || undefined,
        hasTranscript,
        hasRecording,
        summary: row.summary || undefined,
        terminationReason: row.termination_reason || undefined,
        transferStatus: row.transfer_status || null,
        transferDestination: row.transfer_destination || null,
      };
    });

    return {
      calls,
      total,
      limit,
      offset,
    };
  }

  /**
   * Returns complete call details, structured transcript turns, and AI extraction.
   */
  async getCallDetails(
    callId: string,
    organizationId: string
  ): Promise<CallDetailView | null> {
    const queryStr = `
      SELECT 
        cr.*,
        a.name AS agent_name,
        a.primary_language AS agent_language,
        COALESCE(a.is_subagent, FALSE) AS is_subagent,
        a.agent_role,
        a.parent_agent_id,
        pa.name AS parent_agent_name,
        a.voice_id,
        l.id AS lead_id,
        l.full_name AS lead_name,
        l.email AS lead_email,
        l.status AS lead_status,
        cp.id AS campaign_id,
        cp.name AS campaign_name,
        COALESCE(cr.project_id, cp.project_id) AS computed_project_id,
        p.name AS project_name
      FROM public.call_records cr
      LEFT JOIN public.agents a ON cr.agent_id = a.id
      LEFT JOIN public.agents pa ON a.parent_agent_id = pa.id
      LEFT JOIN public.leads l ON cr.lead_id = l.id
      LEFT JOIN public.campaigns cp ON cr.campaign_id = cp.id
      LEFT JOIN public.projects p ON (cr.project_id = p.id OR (cr.project_id IS NULL AND cp.project_id = p.id))
      WHERE cr.id = $1 AND cr.organization_id = $2
      LIMIT 1;
    `;

    const res = await db.query(queryStr, [callId, organizationId]);
    if (res.rowCount === 0) return null;

    const row = res.rows[0];

    // Structured transcript turns parser
    const transcriptTurns: StructuredTurn[] = [];

    if (Array.isArray(row.transcript_json) && row.transcript_json.length > 0) {
      row.transcript_json.forEach((turn: any, idx: number) => {
        const rawRole = (turn.role || '').toLowerCase();
        const role: 'assistant' | 'user' | 'system' =
          rawRole === 'agent' || rawRole === 'assistant'
            ? 'assistant'
            : rawRole === 'system'
            ? 'system'
            : 'user';

        transcriptTurns.push({
          role,
          speaker: role === 'assistant' ? (row.agent_name || 'AI Agent') : 'Customer',
          content: turn.content || turn.text || turn.message || '',
          time: turn.time || turn.timestamp || null,
          sequenceId: idx + 1,
        });
      });
    } else if (row.transcript_text && row.transcript_text.trim().length > 0) {
      const lines = row.transcript_text.split('\n');
      lines.forEach((line: string, idx: number) => {
        const colonIdx = line.indexOf(':');
        if (colonIdx > 0 && colonIdx < 20) {
          const rawRole = line.slice(0, colonIdx).trim().toLowerCase();
          const content = line.slice(colonIdx + 1).trim();
          if (content.length > 0) {
            const role: 'assistant' | 'user' | 'system' =
              rawRole === 'agent' || rawRole === 'assistant'
                ? 'assistant'
                : rawRole === 'system'
                ? 'system'
                : 'user';

            transcriptTurns.push({
              role,
              speaker: role === 'assistant' ? (row.agent_name || 'AI Agent') : 'Customer',
              content,
              sequenceId: idx + 1,
            });
          }
        } else if (line.trim().length > 0) {
          transcriptTurns.push({
            role: 'assistant',
            speaker: row.agent_name || 'AI Agent',
            content: line.trim(),
            sequenceId: idx + 1,
          });
        }
      });
    }

    // Determine transcript processing status
    let transcriptStatus: 'AVAILABLE' | 'PENDING' | 'UNAVAILABLE' = 'UNAVAILABLE';
    if (transcriptTurns.length > 0 || (row.transcript_text && row.transcript_text.trim().length > 0)) {
      transcriptStatus = 'AVAILABLE';
    } else if (['INITIATED', 'RINGING', 'IN_PROGRESS'].includes(row.status) || row.sync_status === 'PENDING') {
      transcriptStatus = 'PENDING';
    }

    // Fetch latest transcript lead analysis if present
    const analysisRes = await db.query(
      `SELECT * FROM public.transcript_lead_analyses WHERE call_id = $1 ORDER BY updated_at DESC LIMIT 1`,
      [callId]
    );

    let aiAnalysis: CallDetailView['aiAnalysis'] = null;
    if (analysisRes.rowCount && analysisRes.rowCount > 0) {
      const anRow = analysisRes.rows[0];
      const structured = anRow.structured_output || {};
      const conv = anRow.conversation_analysis || {};
      const sales = anRow.sales || {};

      aiAnalysis = {
        comprehensiveParagraph:
          structured.comprehensive_paragraph ||
          conv.comprehensive_paragraph ||
          conv.summary ||
          row.summary ||
          'Analysis pending for this call session.',
        classification:
          (structured.classification ||
          anRow.lead_temperature ||
          row.qualification_status ||
          'INSUFFICIENT INFORMATION').toUpperCase() as any,
        classificationReasoning:
          structured.classification_reasoning ||
          conv.classification_reasoning ||
          'Classification determined from conversation evaluation.',
        sentiment:
          structured.customer_sentiment ||
          conv.customer_sentiment ||
          row.sentiment ||
          'NEUTRAL',
        sentimentReasoning:
          structured.sentiment_reasoning ||
          conv.sentiment_reasoning ||
          'Sentiment determined from customer responses.',
        detectedIntent:
          structured.detected_intent ||
          row.intent ||
          'General Inquiry',
        recommendedNextAction:
          structured.sales?.recommended_next_action ||
          sales.recommended_next_action ||
          'Review call transcript and follow up with lead.',
        analyzedAt: anRow.analyzed_at ? new Date(anRow.analyzed_at).toISOString() : undefined,
        status: anRow.status || 'COMPLETED',
      };
    } else if (row.summary || (row.extraction_data && row.extraction_data.comprehensive_paragraph) || row.transcript_text || row.qualification_status) {
      const ext = row.extraction_data || {};
      const isQualified = row.is_qualified || row.qualification_status === 'HOT';
      const defaultTemp = ext.classification || row.qualification_status || (isQualified ? 'HOT' : 'WARM');
      aiAnalysis = {
        comprehensiveParagraph: ext.comprehensive_paragraph || row.summary || (row.transcript_text ? 'Conversation recorded and analyzed for sales intent.' : 'Call session completed.'),
        classification: (defaultTemp || 'INSUFFICIENT INFORMATION').toUpperCase() as any,
        classificationReasoning: ext.classification_reasoning || (row.summary ? `Summary: ${row.summary}` : 'Automated sales qualification check.'),
        sentiment: ext.customer_sentiment || row.sentiment || 'NEUTRAL',
        sentimentReasoning: ext.sentiment_reasoning || 'Derived from customer response tone.',
        detectedIntent: ext.detected_intent || row.intent || (isQualified ? 'Property / Product Inquiry' : 'General Inquiry'),
        recommendedNextAction: ext.recommended_next_action || (isQualified ? 'Priority callback by assigned agent.' : 'Review call transcript and follow up with lead.'),
        status: 'COMPLETED',
      };

      // Ensure full Groq analysis is triggered in background if transcript exists
      if (row.transcript_text && row.transcript_text.trim().length > 10) {
        import('./aiLeadAnalysisService').then(({ aiLeadAnalysisService }) => {
          aiLeadAnalysisService.analyzeCallTranscript(callId).catch(() => {});
        }).catch(() => {});
      }
    }

    // Extract structured AI extraction & missing fields
    const extractionData = row.extraction_data || {};
    const expectedKeys = [
      'customer_intent',
      'qualification',
      'interest_level',
      'budget',
      'timeline',
      'preferred_language',
    ];
    const missingFields: string[] = expectedKeys.filter((k) => !extractionData[k]);

    // Sanitize provider metadata
    const rawMeta = row.provider_metadata || {};
    const safeProviderMetadata = {
      provider: rawMeta.provider || rawMeta.telephony_data?.provider || 'Bolna Telephony',
      carrier: rawMeta.carrier || rawMeta.telephony_data?.to_number_carrier || null,
      hangupReason: rawMeta.telephony_data?.hangup_reason || row.termination_reason || null,
      hangupBy: rawMeta.telephony_data?.hangup_by || null,
      latency: rawMeta.latency_data || null,
      costCurrency: row.provider_cost_currency || 'INR',
      providerCost: parseFloat(row.provider_cost || '0'),
    };

    return {
      id: row.id,
      organizationId: row.organization_id,
      bolnaExecutionId: row.bolna_execution_id || undefined,
      recipientPhone: row.recipient_phone,
      maskedPhone: telecomCompliance.maskPhone(row.recipient_phone),
      callerPhone: row.caller_phone || undefined,
      customerName: row.lead_name || undefined,
      direction: row.direction || 'OUTBOUND',
      callType: row.call_type || 'OUTBOUND',
      status: (row.status || 'INITIATED').toUpperCase(),
      syncStatus: (row.sync_status || 'PENDING').toUpperCase(),
      startTime: row.start_time ? new Date(row.start_time).toISOString() : undefined,
      endTime: row.end_time ? new Date(row.end_time).toISOString() : undefined,
      durationSeconds: Number(row.duration_seconds || 0),
      billableSeconds: Number(row.billable_seconds || 0),
      billableAmountInr: parseFloat(row.billable_amount_inr || '0'),
      terminationReason: row.termination_reason || undefined,
      transferStatus: row.transfer_status || null,
      transferDestination: row.transfer_destination || null,
      transferData: rawMeta.transfer_call_data || null,
      hasRecording: Boolean(row.recording_url && row.recording_url.trim().length > 0),
      recordingUrl: row.recording_url || null,
      hasTranscript: transcriptStatus === 'AVAILABLE',
      transcriptText: row.transcript_text || null,
      transcriptTurns,
      transcriptStatus,
      lastSyncedAt: row.updated_at ? new Date(row.updated_at).toISOString() : undefined,
      summary: row.summary || null,
      sentiment: row.sentiment || null,
      intent: row.intent || null,
      qualificationStatus: row.qualification_status || 'UNKNOWN',
      extractionData,
      missingFields,
      aiAnalysis,
      safeProviderMetadata,
      agent: row.agent_name
        ? {
            id: row.agent_id || undefined,
            name: row.agent_name,
            isSubagent: Boolean(row.is_subagent),
            agentRole: row.agent_role || undefined,
            parentAgentId: row.parent_agent_id || undefined,
            parentAgentName: row.parent_agent_name || undefined,
            primaryLanguage: row.agent_language || undefined,
            voiceId: row.voice_id || undefined,
          }
        : null,
      campaign: row.campaign_id
        ? {
            id: row.campaign_id,
            name: row.campaign_name || 'Campaign',
          }
        : null,
      project: row.computed_project_id
        ? {
            id: row.computed_project_id,
            name: row.project_name || 'Project',
          }
        : null,
      lead: row.lead_id
        ? {
            id: row.lead_id,
            name: row.lead_name || 'Lead',
            email: row.lead_email || undefined,
            status: row.lead_status || undefined,
          }
        : null,
    };
  }

  /**
   * Synchronizes an individual call execution from Bolna API on demand.
   */
  async syncCall(
    callId: string,
    organizationId: string
  ): Promise<{ success: boolean; call?: CallDetailView; error?: string }> {
    const res = await db.query(
      `SELECT id, bolna_execution_id, organization_id FROM public.call_records WHERE id = $1 AND organization_id = $2`,
      [callId, organizationId]
    );

    if (res.rowCount === 0) {
      return { success: false, error: 'Call record not found or unauthorized' };
    }

    const call = res.rows[0];
    if (!call.bolna_execution_id) {
      return { success: false, error: 'Call has no associated provider execution ID' };
    }

    const syncResult = await callSyncService.syncExecution(call.bolna_execution_id, undefined, {
      organizationId,
    });

    if (!syncResult.success) {
      return { success: false, error: syncResult.error || 'Provider synchronization failed' };
    }

    const updated = await this.getCallDetails(callId, organizationId);
    return {
      success: true,
      call: updated || undefined,
    };
  }

  /**
   * Retrieves dropdown filter options (agents, campaigns, projects) for the organization.
   */
  async getFilterOptions(organizationId: string): Promise<{
    agents: Array<{ id: string; name: string; isSubagent: boolean; role?: string }>;
    campaigns: Array<{ id: string; name: string }>;
    projects: Array<{ id: string; name: string }>;
  }> {
    const [agentsRes, campaignsRes, projectsRes] = await Promise.all([
      db.query(
        `SELECT id, name, is_subagent, agent_role 
         FROM public.agents 
         WHERE organization_id = $1 
         ORDER BY is_subagent ASC, name ASC;`,
        [organizationId]
      ),
      db.query(
        `SELECT id, name 
         FROM public.campaigns 
         WHERE organization_id = $1 
         ORDER BY name ASC;`,
        [organizationId]
      ),
      db.query(
        `SELECT id, name 
         FROM public.projects 
         WHERE organization_id = $1 
         ORDER BY name ASC;`,
        [organizationId]
      ),
    ]);

    return {
      agents: agentsRes.rows.map((r) => ({
        id: r.id,
        name: r.name,
        isSubagent: Boolean(r.is_subagent),
        role: r.agent_role || undefined,
      })),
      campaigns: campaignsRes.rows.map((r) => ({
        id: r.id,
        name: r.name,
      })),
      projects: projectsRes.rows.map((r) => ({
        id: r.id,
        name: r.name,
      })),
    };
  }
}

export const callHistoryService = new CallHistoryService();
export default callHistoryService;
