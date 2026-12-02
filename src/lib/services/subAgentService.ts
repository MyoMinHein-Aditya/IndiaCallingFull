/**
 * India Calling — Sub-Agent Management & Configuration Inheritance Engine
 * 
 * Rules:
 * - Sub-agents belong strictly to the same organization as their parent agent.
 * - Configuration Inheritance:
 *   - Base persona, voice settings, and LLM settings are inherited by default.
 *   - Sub-agent-specific overrides (prompt canvas, welcome messages, specific role).
 *   - Strict Security Boundary: Tools and sensitive permissions are NOT automatically inherited.
 *     Tools must be explicitly whitelisted in `allowedTools`.
 * - Multi-agent delegation support.
 */

import { query, withTransaction } from '@/lib/db/db';
import { bolnaService } from './bolnaService';

export interface SubAgentCreationInput {
  organizationId: string;
  parentAgentId: string;
  name: string;
  description?: string;
  agentRole?: string; // 'SPECIALIST' | 'ESCALATION' | 'BOOKING_AGENT' | 'QUALIFIER'
  objective?: string;
  customPrompt?: string;
  inboundWelcomeMessage?: string;
  outboundWelcomeMessage?: string;
  allowedTools?: string[]; // e.g. ['book_appointment'] or ['transfer_call']
  knowledgeDocumentIds?: string[];
  overrides?: {
    llmProvider?: string;
    llmModel?: string;
    temperature?: number;
    voiceId?: string;
    voiceProvider?: string;
    primaryLanguage?: string;
  };
}

export class SubAgentService {
  /**
   * Resolves effective configuration for a sub-agent by merging parent settings and explicit overrides
   */
  resolveInheritedConfig(parentAgent: any, subAgentInput: Partial<SubAgentCreationInput>) {
    const parentCanonical = parentAgent.canonical_config || {};
    const overrides = subAgentInput.overrides || {};

    const effectiveLanguage = overrides.primaryLanguage || parentAgent.primary_language || 'hi-IN';
    const effectiveVoiceProvider = overrides.voiceProvider || parentAgent.voice_provider || 'elevenlabs';
    const effectiveVoiceId = overrides.voiceId || parentAgent.voice_id || 'swara';
    const effectiveLlmProvider = overrides.llmProvider || parentAgent.llm_provider || 'openai';
    const effectiveLlmModel = overrides.llmModel || parentAgent.llm_model || 'gpt-4o-mini';
    const effectiveTemp = overrides.temperature ?? parentCanonical.temperature ?? 0.3;

    // Filter tools: Only explicitly authorized tools are permitted (strict security boundary)
    const parentTools = parentCanonical.tools || {};
    const allowed = new Set(subAgentInput.allowedTools || []);

    const effectiveTools: Record<string, any> = {};
    if (allowed.has('appointmentBooking') && parentTools.appointmentBooking) {
      effectiveTools.appointmentBooking = true;
    }
    if (allowed.has('transferToHuman') && parentTools.transferToHuman) {
      effectiveTools.transferToHuman = true;
      effectiveTools.transferNumber = parentTools.transferNumber;
    }

    const effectiveCanvas = {
      introduction:
        subAgentInput.outboundWelcomeMessage ||
        subAgentInput.inboundWelcomeMessage ||
        parentCanonical.canvasSections?.introduction ||
        `Namaste, I am ${subAgentInput.name || 'Assistant'}. How may I help you?`,
      conversationFlow:
        subAgentInput.customPrompt ||
        parentCanonical.canvasSections?.conversationFlow ||
        'Specialized sub-agent flow.',
      faqs: parentCanonical.canvasSections?.faqs || '',
      closing: parentCanonical.canvasSections?.closing || '',
      guardrails: parentCanonical.canvasSections?.guardrails || '',
      escalation: parentCanonical.canvasSections?.escalation || '',
    };

    return {
      name: subAgentInput.name,
      description: subAgentInput.description || `Sub-agent under ${parentAgent.name}`,
      parentAgentId: parentAgent.id,
      agentRole: subAgentInput.agentRole || 'SPECIALIST',
      isSubagent: true,
      primaryLanguage: effectiveLanguage,
      voiceProvider: effectiveVoiceProvider,
      voiceId: effectiveVoiceId,
      llmProvider: effectiveLlmProvider,
      llmModel: effectiveLlmModel,
      temperature: effectiveTemp,
      allowedTools: Array.from(allowed),
      knowledgeDocumentIds: subAgentInput.knowledgeDocumentIds || [],
      inheritedSettings: {
        voiceInherited: !overrides.voiceId,
        llmInherited: !overrides.llmModel,
        languageInherited: !overrides.primaryLanguage,
      },
      canonicalConfig: {
        ...parentCanonical,
        name: subAgentInput.name,
        businessRole: subAgentInput.agentRole || 'Specialist',
        parentAgentId: parentAgent.id,
        isSubagent: true,
        allowedTools: Array.from(allowed),
        canvasSections: effectiveCanvas,
        tools: effectiveTools,
        welcomeMessage: subAgentInput.outboundWelcomeMessage || effectiveCanvas.introduction,
        inboundWelcomeMessage: subAgentInput.inboundWelcomeMessage || '',
        outboundWelcomeMessage: subAgentInput.outboundWelcomeMessage || '',
      },
    };
  }

  /**
   * Creates a sub-agent with full database persistence and optional voice engine cloud synchronization
   */
  async createSubAgent(input: SubAgentCreationInput) {
    const { organizationId, parentAgentId } = input;

    // Verify parent agent exists within the same organization
    const parentRes = await query(
      `SELECT * FROM public.agents WHERE id = $1 AND organization_id = $2;`,
      [parentAgentId, organizationId]
    );

    if (parentRes.rowCount === 0) {
      throw new Error(`Parent agent "${parentAgentId}" not found in organization "${organizationId}".`);
    }

    const parent = parentRes.rows[0];
    const resolved = this.resolveInheritedConfig(parent, input);
    const subAgentId = `subagent_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // Sync subagent to voice engine
    const syncRes = await bolnaService.syncAgent(
      {
        name: resolved.name,
        agentMode: parent.agent_mode || 'OUTBOUND',
        primaryLanguage: resolved.primaryLanguage,
        voiceProvider: resolved.voiceProvider,
        voiceId: resolved.voiceId,
        llmProvider: resolved.llmProvider,
        llmModel: resolved.llmModel,
        canonicalConfig: resolved.canonicalConfig,
      },
      { id: organizationId }
    );

    const bolnaAgentId = syncRes.bolnaAgentId || null;
    const syncStatus = syncRes.synced ? 'SYNCED' : 'FAILED';

    const insertRes = await query(
      `INSERT INTO public.agents (
         id, organization_id, parent_agent_id, is_subagent, agent_role,
         bolna_agent_id, name, description, objective, agent_mode,
         is_active, sync_status, canonical_config, prompt_canvas,
         inbound_welcome_message, outbound_welcome_message,
         primary_language, voice_provider, voice_id,
         llm_provider, llm_model, last_synced_at
       ) VALUES ($1, $2, $3, TRUE, $4, $5, $6, $7, $8, $9, TRUE, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
       RETURNING *;`,
      [
        subAgentId,
        organizationId,
        parentAgentId,
        resolved.agentRole,
        bolnaAgentId,
        resolved.name,
        resolved.description,
        input.objective || parent.objective || 'Sub-agent task execution',
        parent.agent_mode,
        syncStatus,
        JSON.stringify(resolved.canonicalConfig),
        JSON.stringify(resolved.canonicalConfig.canvasSections),
        input.inboundWelcomeMessage || null,
        input.outboundWelcomeMessage || null,
        resolved.primaryLanguage,
        resolved.voiceProvider,
        resolved.voiceId,
        resolved.llmProvider,
        resolved.llmModel,
        syncRes.synced ? new Date().toISOString() : null,
      ]
    );

    return {
      success: true,
      subAgent: insertRes.rows[0],
      bolnaAgentId,
      syncStatus,
    };
  }

  /**
   * Retrieves all sub-agents linked to a parent agent
   */
  async getSubAgentsForParent(parentAgentId: string, organizationId: string) {
    const res = await query(
      `SELECT * FROM public.agents
       WHERE parent_agent_id = $1 AND organization_id = $2
       ORDER BY created_at DESC;`,
      [parentAgentId, organizationId]
    );
    return res.rows;
  }
}

export const subAgentService = new SubAgentService();
