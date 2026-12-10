/**
 * India Calling — Enterprise AI Manager Orchestrator Service
 * 
 * Strict Architectural Separation:
 * - AI System A: India Calling AI Manager (Internal application assistant).
 * - Exclusively powered by Groq API using model 'openai/gpt-oss-20b'.
 * - Operates internal India Calling features (agents, campaigns, calls, knowledge, billing).
 * - NEVER powers or replaces voice engine's live conversational voice calling pipeline.
 * - Anti-IDOR: Organization tenant context is strictly enforced from authenticated session.
 * - Sensitive operations require explicit confirmation.
 * - Transparent response metadata: engine ('groq' vs 'local'), model, fallbackUsed, providerError.
 */

import { db } from '@/lib/db/db';
import { groqService, ChatMessage, ProviderErrorDetail, ToolDefinition } from '@/lib/services/groqService';
import { aiToolsService, AI_TOOL_DEFINITIONS, ToolExecutionResult } from '@/lib/services/aiToolsService';
import { auditService } from '@/lib/services/auditService';
import { aiResponseFormatter } from '@/lib/services/aiResponseFormatter';
import { CUSTOMER_RATE_PER_MIN } from '@/lib/billing/rates';

export interface ProcessMessageInput {
  organizationId: string;
  userId: string;
  message: string;
  conversationId?: string;
  userRole?: string;
  disableFallback?: boolean;
}

export interface ProcessMessageResponse {
  success: boolean;
  conversationId: string;
  reply: string;
  response: string; // Parity field for Section 7 format
  engine: 'groq' | 'local';
  model: string;
  fallbackUsed: boolean;
  providerError?: ProviderErrorDetail;
  toolExecutions?: Array<{
    name: string;
    arguments: Record<string, any>;
    result: any;
  }>;
  requiresApproval?: boolean;
  pendingActionId?: string;
  previewSummary?: string;
}

function sanitizeResult(obj: any): any {
  if (!obj) return obj;
  if (typeof obj === 'string') {
    return obj
      .replace(/bolna_agent_id/gi, 'telephony_agent_id')
      .replace(/bolna_execution_id/gi, 'telephony_execution_id')
      .replace(/bolnaAgentId/gi, 'telephonyAgentId')
      .replace(/bolnaExecutionId/gi, 'telephonyExecutionId')
      .replace(/sync_agent_to_bolna/gi, 'sync_voice_agent')
      .replace(/IndiaCalling Voice AI Cloud/gi, 'India Calling Voice Cloud')
      .replace(/IndiaCalling Voice AI/gi, 'India Calling Voice Engine')
      .replace(/voice engine/gi, 'Voice Telephony Network')
      .replace(/voice engine/gi, 'India Calling Voice Network')
      .replace(/\bbolna\b/gi, 'voice engine')
      .replace(/Bolna/g, 'Voice Engine');
  }
  if (Array.isArray(obj)) {
    return obj.map(sanitizeResult);
  }
  if (typeof obj === 'object') {
    const clean: Record<string, any> = {};
    for (const [k, v] of Object.entries(obj)) {
      const cleanKey = k
        .replace(/^bolna_agent_id$/, 'gateway_agent_id')
        .replace(/^bolna_execution_id$/, 'execution_id')
        .replace(/^bolnaAgentId$/, 'gatewayAgentId')
        .replace(/^bolnaExecutionId$/, 'executionId')
        .replace(/^bolna/, 'telephony');
      clean[cleanKey] = sanitizeResult(v);
    }
    return clean;
  }
  return obj;
}

function condenseToolResultForPrompt(data: any): any {
  const sanitized = sanitizeResult(data);
  if (!sanitized || typeof sanitized !== 'object') return sanitized;
  if (Array.isArray(sanitized)) {
    if (sanitized.length > 5) {
      return {
        items: sanitized.slice(0, 5),
        totalCount: sanitized.length,
        note: `Showing first 5 of ${sanitized.length} records to conserve token budget.`,
      };
    }
    return sanitized;
  }
  const condensed: Record<string, any> = {};
  for (const [key, val] of Object.entries(sanitized)) {
    if (Array.isArray(val) && val.length > 5) {
      condensed[key] = {
        items: val.slice(0, 5),
        totalCount: val.length,
        note: `Showing first 5 of ${val.length} records to conserve token budget`,
      };
    } else if (typeof val === 'string' && val.length > 1000) {
      condensed[key] = val.substring(0, 950) + '... [truncated for token budget]';
    } else {
      condensed[key] = val;
    }
  }
  return condensed;
}

function selectRelevantTools(userMessage: string): ToolDefinition[] {
  const lower = userMessage.toLowerCase();
  const selected = new Set<string>();

  const isBilling = /bill|invoice|wallet|balance|pricing|payment|rate|cost|usage|subscription/i.test(lower);
  const isAgent = /agent|voice|bot|prompt|greet|welcome|hangup|temperature|transfer|stt|tts|speech/i.test(lower);
  const isCampaign = /campaign|lead|dispatch|audience|contact|blast|batch/i.test(lower);
  const isCall = /call|transcript|analytic|insight|recording|outcome|qualification|score/i.test(lower);
  const isAppointment = /appointment|calendar|slot|schedule|booking|meet/i.test(lower);
  const isKnowledge = /knowledge|doc|document|chunk|file|rag|faq/i.test(lower);

  // If specific domain detected, select matching tools
  if (isBilling) {
    ['get_organization_settings', 'get_billing_summary', 'get_billing_details', 'get_usage_details', 'generate_invoice_preview'].forEach((t) => selected.add(t));
  }
  if (isAgent) {
    ['get_agents', 'create_agent', 'update_agent', 'get_agent_configuration', 'validate_agent', 'sync_voice_agent', 'sync_agent_to_bolna', 'get_available_voices', 'get_available_models', 'update_welcome_message', 'update_master_prompt', 'update_hangup_message', 'update_temperature', 'update_transfer_configuration'].forEach((t) => selected.add(t));
  }
  if (isCampaign) {
    ['get_campaigns', 'get_campaign_details', 'create_campaign', 'upload_leads', 'validate_leads', 'preview_campaign', 'dispatch_campaign', 'pause_campaign', 'resume_campaign', 'get_agents'].forEach((t) => selected.add(t));
  }
  if (isCall) {
    ['get_call_analytics', 'get_call_results', 'get_campaign_summary', 'analyze_campaign', 'get_call_transcript', 'get_call_analysis', 'extract_lead_insights'].forEach((t) => selected.add(t));
  }
  if (isAppointment) {
    ['get_calendar_availability', 'create_appointment', 'update_appointment'].forEach((t) => selected.add(t));
  }
  if (isKnowledge) {
    ['get_knowledge_base_references', 'upload_knowledge_document', 'process_knowledge_document', 'associate_knowledge_with_agent', 'manage_knowledge_base'].forEach((t) => selected.add(t));
  }

  // If no specific domain matched or general prompt, provide essential core tools
  if (selected.size === 0) {
    ['get_agents', 'create_agent', 'get_campaigns', 'create_campaign', 'get_call_analytics', 'get_billing_summary'].forEach((t) => selected.add(t));
  }

  return AI_TOOL_DEFINITIONS.filter((tool) => selected.has(tool.function.name));
}

export class AiManagerService {
  /**
   * Processes a natural language instruction from the authenticated user.
   */
  public async processMessage(input: ProcessMessageInput): Promise<ProcessMessageResponse> {
    const { organizationId, userId, message, userRole = 'MEMBER', disableFallback = false } = input;
    const cleanMsg = (message || '').trim();

    if (!cleanMsg) {
      throw new Error('Message cannot be empty.');
    }

    // 1. Resolve or create persistent conversation session with tenant and user scoping
    let conversationId: string = input.conversationId || '';
    if (!conversationId || conversationId === 'new') {
      const convRes = await db.query(
        `
        INSERT INTO public.ai_conversations (
          organization_id, user_id, title, status, context, created_at, updated_at
        ) VALUES ($1, $2, $3, 'ACTIVE', '{}'::jsonb, NOW(), NOW())
        RETURNING id;
        `,
        [organizationId, userId, cleanMsg.length > 40 ? cleanMsg.substring(0, 37) + '...' : cleanMsg]
      );
      conversationId = convRes.rows[0].id;
    } else {
      // Anti-IDOR: Verify conversation belongs strictly to caller's organization and user
      const checkRes = await db.query(
        `SELECT id FROM public.ai_conversations WHERE id = $1 AND organization_id = $2 AND user_id = $3;`,
        [conversationId, organizationId, userId]
      );
      if (checkRes.rowCount === 0) {
        // Fall back to creating a new conversation
        const convRes = await db.query(
          `
          INSERT INTO public.ai_conversations (
            organization_id, user_id, title, status, context, created_at, updated_at
          ) VALUES ($1, $2, $3, 'ACTIVE', '{}'::jsonb, NOW(), NOW())
          RETURNING id;
          `,
          [organizationId, userId, cleanMsg.length > 40 ? cleanMsg.substring(0, 37) + '...' : cleanMsg]
        );
        conversationId = convRes.rows[0].id;
      } else {
        await db.query(
          `UPDATE public.ai_conversations SET updated_at = NOW() WHERE id = $1;`,
          [conversationId]
        );
      }
    }

    // 2. Fetch recent conversation message history (last 6 messages to stay well within TPM limit)
    const historyRes = await db.query(
      `
      SELECT role, content, tool_calls, tool_call_id, name
      FROM public.ai_messages
      WHERE conversation_id = $1 AND organization_id = $2
      ORDER BY created_at ASC
      LIMIT 6;
      `,
      [conversationId, organizationId]
    );

    // 3. Fetch Organization context (agents count, campaigns count, wallet balance)
    const [orgRes, agentsRes, campaignsRes] = await Promise.all([
      db.query(`SELECT name, display_name, industry, balance_inr, telephony_rate_per_min FROM public.organizations WHERE id = $1;`, [organizationId]),
      db.query(`SELECT COUNT(*)::int AS count FROM public.agents WHERE organization_id = $1 AND is_active = TRUE;`, [organizationId]),
      db.query(`SELECT COUNT(*)::int AS count FROM public.campaigns WHERE organization_id = $1;`, [organizationId]),
    ]);

    const org = orgRes.rows[0] || { name: 'Business', balance_inr: 0, telephony_rate_per_min: CUSTOMER_RATE_PER_MIN };
    const activeAgentsCount = agentsRes.rows[0]?.count || 0;
    const totalCampaignsCount = campaignsRes.rows[0]?.count || 0;

    // 4. Build System Instructions Prompt
    const systemPrompt = `You are the India Calling AI Manager, an expert internal application assistant for Indian businesses.
Organization: ${org.display_name || org.name}
Industry: ${org.industry || 'General Business'}
Active AI Agents: ${activeAgentsCount}
Total Campaigns: ${totalCampaignsCount}
Wallet Balance: ₹${Number(org.balance_inr || 0).toFixed(2)}
Telephony Calling Window: 09:00 - 21:00 IST (TRAI Standard Compliance)

STRICT ARCHITECTURAL SEPARATION:
You are System A (India Calling AI Manager). You operate the India Calling application by calling backend tools.
You are NOT the voice LLM used on customer telephone calls (System B is the separate voice telephony engine).
Do not attempt to conduct live telephone calls yourself.

APPROVED OPERATIONS & TOOLS:
1. Agent Management:
   - get_agents, create_agent, update_agent, get_agent_configuration, analyze_agent_configuration, validate_agent, sync_voice_agent, verify_remote_agent, delete_agent, get_available_voices.
   - PRECISE PROMPT EDITING:
     * If user asks to change or update the opening greeting / welcome message: invoke update_welcome_message.
     * If user asks to update the agent's behavior, instructions, canvas, or master prompt: invoke update_master_prompt.
     * If user asks to change or update the closing / hangup message: invoke update_hangup_message.
     * NEVER wipe out or overwrite other prompt sections when only one section was requested!
     * If user asks to adjust temperature / creativity: invoke update_temperature.
     * If user asks to set up call transfer: invoke update_transfer_configuration.
     * If user asks to set up extractions: invoke update_extraction_schema.
2. Campaign Management: get_campaigns, get_campaign_details, create_campaign, upload_leads, validate_leads, preview_campaign, dispatch_campaign, pause_campaign, resume_campaign.
3. Call Intelligence: get_call_analytics, get_call_results, get_campaign_summary, analyze_campaign, get_call_transcript, get_call_analysis, extract_lead_insights.
4. Indian Calendar & Appointments: get_calendar_availability, create_appointment, update_appointment.
5. Knowledge Base: get_knowledge_base_references, upload_knowledge_document, process_knowledge_document, associate_knowledge_with_agent, manage_knowledge_base.
6. Organization & Billing: get_organization_settings, get_billing_summary, get_billing_details, get_usage_details, generate_invoice_preview, reset_organization_data.

GUIDELINES:
- When the user asks about voice agents, campaigns, calls, knowledge, or billing, ALWAYS invoke the corresponding backend tool to retrieve factual database records.
- NEVER fabricate fake agents, fake campaigns, or fake metrics.
- Sensitive operations (dispatching campaigns, deleting agents, resetting data) require user confirmation before execution.
- Be concise, professional, and courteous with natural Indian business diction.`;

    // 5. Assemble messages array
    const chatMessages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
    ];

    for (const row of historyRes.rows) {
      // Truncate overly verbose historical payloads (e.g. large JSON dumps) to conserve tokens
      let content = row.content || '';
      if (content.length > 800) {
        content = content.substring(0, 750) + '... [truncated]';
      }

      const msg: ChatMessage = {
        role: row.role as any,
        content,
      };
      if (row.role === 'assistant' && Array.isArray(row.tool_calls) && row.tool_calls.length > 0) {
        msg.tool_calls = row.tool_calls;
      }
      if (row.role === 'tool') {
        if (row.name) msg.name = row.name;
        if (row.tool_call_id) msg.tool_call_id = row.tool_call_id;
      }
      chatMessages.push(msg);
    }

    // Append current user message
    chatMessages.push({ role: 'user', content: cleanMsg });

    // Persist user message to DB
    await db.query(
      `
      INSERT INTO public.ai_messages (
        conversation_id, organization_id, role, content
      ) VALUES ($1, $2, 'user', $3);
      `,
      [conversationId, organizationId, cleanMsg]
    );

    // 6. Request Groq Completion using dynamic tool selection and token budget
    const relevantTools = selectRelevantTools(cleanMsg);
    const completion = await groqService.chatCompletion({
      messages: chatMessages,
      tools: relevantTools,
      toolChoice: 'auto',
      maxTokens: 512,
      disableFallback,
      organizationId,
    });

    const isFallback = completion.isFallback;
    const engine = completion.engine;
    const currentModel = completion.model;
    const providerError = completion.providerError;

    // 7. Handle Tool Calls if generated
    if (completion.toolCalls && completion.toolCalls.length > 0) {
      const toolExecutions: Array<{ name: string; arguments: Record<string, any>; result: any }> = [];

      for (const tc of completion.toolCalls) {
        const result: ToolExecutionResult = await aiToolsService.executeTool(
          tc.name,
          tc.arguments || {},
          {
            organizationId,
            userId,
            userRole,
            conversationId,
            approved: false,
          }
        );

        const sanitizedData = sanitizeResult(result.data || { error: result.error });

        toolExecutions.push({
          name: tc.name,
          arguments: tc.arguments || {},
          result: sanitizedData,
        });

        // If tool is SENSITIVE and requires approval, halt and return approval request
        if (result.requiresApproval) {
          const assistantReply = sanitizeResult(
            result.previewSummary ||
            `I have prepared the operation (${tc.name}). This sensitive action requires your explicit approval before execution.`
          );

          await db.query(
            `
            INSERT INTO public.ai_messages (
              conversation_id, organization_id, role, content, metadata
            ) VALUES ($1, $2, 'assistant', $3, $4);
            `,
            [
              conversationId,
              organizationId,
              assistantReply,
              JSON.stringify({
                requiresApproval: true,
                pendingActionId: result.pendingActionId,
                previewSummary: result.previewSummary,
              }),
            ]
          );

          return {
            success: true,
            conversationId,
            reply: assistantReply,
            response: assistantReply,
            engine,
            model: currentModel,
            fallbackUsed: isFallback,
            providerError,
            requiresApproval: true,
            pendingActionId: result.pendingActionId,
            previewSummary: result.previewSummary,
            toolExecutions,
          };
        }

        // Add tool result to conversation history for LLM synthesis
        chatMessages.push({
          role: 'assistant',
          content: '',
          tool_calls: [
            {
              id: tc.id,
              type: 'function',
              function: {
                name: tc.name,
                arguments: JSON.stringify(tc.arguments || {}),
              },
            },
          ],
        });

        // Condense tool result before sending to prompt to avoid 429 TPM overage
        const condensedForPrompt = condenseToolResultForPrompt(result.data || { error: result.error });

        chatMessages.push({
          role: 'tool',
          name: tc.name,
          tool_call_id: tc.id,
          content: JSON.stringify(condensedForPrompt),
        });

        // Persist full tool result message to database
        await db.query(
          `
          INSERT INTO public.ai_messages (
            conversation_id, organization_id, role, content, name, tool_call_id, metadata
          ) VALUES ($1, $2, 'tool', $3, $4, $5, $6);
          `,
          [
            conversationId,
            organizationId,
            JSON.stringify(sanitizedData),
            tc.name,
            tc.id,
            JSON.stringify({ success: result.success }),
          ]
        );
      }

      // Re-invoke Groq to produce final conversational explanation with reduced maxTokens
      let finalReply = '';
      let finalEngine = engine;
      let finalModel = currentModel;
      let finalFallback = isFallback;
      let finalError = providerError;

      if (!isFallback) {
        try {
          const followUp = await groqService.chatCompletion({
            messages: chatMessages,
            maxTokens: 512,
            temperature: 0.2,
            disableFallback: false,
            organizationId,
          });

          finalReply = followUp.content || '';
          finalEngine = followUp.engine;
          finalModel = followUp.model;
          finalFallback = followUp.isFallback;
          if (followUp.providerError) finalError = followUp.providerError;
        } catch (followUpErr: any) {
          console.warn('[AiManagerService] Groq follow-up synthesis failed, falling back to local formatter:', followUpErr.message);
          finalFallback = true;
          finalEngine = 'local';
          finalModel = 'local-deterministic-engine';
          finalError = groqService.diagnoseError(followUpErr);
        }
      }

      if (!finalReply) {
        const lastExecution = toolExecutions[toolExecutions.length - 1];
        finalReply = aiResponseFormatter.formatToolResult(
          lastExecution?.name || 'operation',
          lastExecution?.result || {},
          lastExecution?.arguments || {}
        );
      }

      // Sanitize all branding from final reply
      finalReply = sanitizeResult(finalReply);

      // Persist final assistant reply
      await db.query(
        `
        INSERT INTO public.ai_messages (
          conversation_id, organization_id, role, content
        ) VALUES ($1, $2, 'assistant', $3);
        `,
        [conversationId, organizationId, finalReply]
      );

      return {
        success: true,
        conversationId,
        reply: finalReply,
        response: finalReply,
        engine: finalEngine,
        model: finalModel,
        fallbackUsed: finalFallback,
        providerError: finalError,
        toolExecutions,
      };
    }

    // 8. Plain conversational response (no tools invoked)
    const replyText = sanitizeResult(
      completion.content ||
      'I am your India Calling AI Manager. You can ask me to create an agent, launch a campaign, or analyze your call results.'
    );

    await db.query(
      `
      INSERT INTO public.ai_messages (
        conversation_id, organization_id, role, content
      ) VALUES ($1, $2, 'assistant', $3);
      `,
      [conversationId, organizationId, replyText]
    );

    return {
      success: true,
      conversationId,
      reply: replyText,
      response: replyText,
      engine,
      model: currentModel,
      fallbackUsed: isFallback,
      providerError,
    };
  }

  /**
   * Approves or rejects a pending sensitive operation.
   */
  public async handleApproval(params: {
    pendingActionId: string;
    organizationId: string;
    userId: string;
    decision: 'APPROVE' | 'REJECT';
  }): Promise<{ success: boolean; status: string; result?: any; error?: string }> {
    const { pendingActionId, organizationId, userId, decision } = params;

    const actionRes = await db.query(
      `
      SELECT * FROM public.ai_pending_actions
      WHERE id = $1 AND organization_id = $2;
      `,
      [pendingActionId, organizationId]
    );

    if (actionRes.rowCount === 0) {
      return { success: false, status: 'NOT_FOUND', error: 'Pending action not found in organization.' };
    }

    const action = actionRes.rows[0];

    if (action.status !== 'PENDING_APPROVAL') {
      return {
        success: false,
        status: action.status,
        error: `Action has already been evaluated (Current status: ${action.status}).`,
      };
    }

    if (decision === 'REJECT') {
      await db.query(
        `UPDATE public.ai_pending_actions SET status = 'REJECTED', updated_at = timezone('utc', now()) WHERE id = $1;`,
        [pendingActionId]
      );

      await auditService.logAudit({
        organizationId,
        userId,
        action: 'AI_MANAGER_ACTION_REJECTED',
        resourceType: 'AI_PENDING_ACTION',
        resourceId: pendingActionId,
        details: { toolName: action.tool_name },
      });

      return { success: true, status: 'REJECTED' };
    }

    // Approved: Execute tool with approved flag
    const rawParams = action.tool_params || {};
    const parsedParams = typeof rawParams === 'string' ? JSON.parse(rawParams) : rawParams;

    const result = await aiToolsService.executeTool(
      action.tool_name,
      parsedParams,
      {
        organizationId,
        userId,
        conversationId: action.conversation_id,
        approved: true,
        pendingActionId,
      }
    );

    if (result.success) {
      await db.query(
        `
        UPDATE public.ai_pending_actions
        SET status = 'EXECUTED', execution_result = $1, executed_at = timezone('utc', now()), updated_at = timezone('utc', now())
        WHERE id = $2;
        `,
        [JSON.stringify(result.data || {}), pendingActionId]
      );

      // Record confirmation message in conversation
      await db.query(
        `
        INSERT INTO public.ai_messages (
          conversation_id, organization_id, role, content
        ) VALUES ($1, $2, 'assistant', $3);
        `,
        [
          action.conversation_id,
          organizationId,
          `Action "${action.tool_name}" was approved and executed successfully. Details: ${JSON.stringify(result.data || {})}`,
        ]
      );

      return { success: true, status: 'EXECUTED', result: result.data };
    } else {
      await db.query(
        `
        UPDATE public.ai_pending_actions
        SET status = 'FAILED', error_message = $1, updated_at = timezone('utc', now())
        WHERE id = $2;
        `,
        [result.error || 'Execution failed', pendingActionId]
      );

      return { success: false, status: 'FAILED', error: result.error };
    }
  }

  /**
   * Retrieves conversation history with tenant isolation and active session restoration.
   */
  public async getHistory(params: {
    organizationId: string;
    userId: string;
    conversationId?: string;
  }) {
    const { organizationId, userId, conversationId } = params;

    // 1. If explicit conversationId is requested, verify tenant and user ownership
    if (conversationId && conversationId !== 'latest' && conversationId !== 'new') {
      const convCheck = await db.query(
        `SELECT id, title, status, context, created_at, updated_at
         FROM public.ai_conversations
         WHERE id = $1 AND organization_id = $2 AND user_id = $3`,
        [conversationId, organizationId, userId]
      );

      if (convCheck.rowCount === 0) {
        return { conversation: null, messages: [] };
      }

      const messagesRes = await db.query(
        `SELECT id, role, content, tool_calls, metadata, created_at
         FROM public.ai_messages
         WHERE conversation_id = $1 AND organization_id = $2
         ORDER BY created_at ASC`,
        [conversationId, organizationId]
      );

      return {
        conversation: convCheck.rows[0],
        messages: messagesRes.rows,
      };
    }

    // 2. Return recent conversations for this user, plus latest active conversation messages
    const convsRes = await db.query(
      `SELECT id, title, status, context, created_at, updated_at
       FROM public.ai_conversations
       WHERE organization_id = $1 AND user_id = $2 AND status = 'ACTIVE'
       ORDER BY updated_at DESC
       LIMIT 15`,
      [organizationId, userId]
    );

    const conversations = convsRes.rows;
    const activeConversation = conversations[0] || null;
    let activeMessages: any[] = [];

    if (activeConversation) {
      const messagesRes = await db.query(
        `SELECT id, role, content, tool_calls, metadata, created_at
         FROM public.ai_messages
         WHERE conversation_id = $1 AND organization_id = $2
         ORDER BY created_at ASC`,
        [activeConversation.id, organizationId]
      );
      activeMessages = messagesRes.rows;
    }

    return {
      conversations,
      activeConversation,
      messages: activeMessages,
    };
  }
}

export const aiManagerService = new AiManagerService();
