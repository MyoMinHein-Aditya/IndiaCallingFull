import { db } from '@/lib/db/db';
import { groqService } from './groqService';
import { extractionService } from './extractionService';

export type LeadTemperature = 'HOT' | 'WARM' | 'COLD' | 'UNCLASSIFIED';

export interface StructuredAiLeadAnalysis {
  schema_version: string;
  call_id: string;
  organization_id: string;
  campaign_id: string | null;
  lead_qualified: boolean;
  lead_temperature: LeadTemperature;
  confidence: number;
  customer: {
    name: string | null;
    phone: string | null;
    email: string | null;
    company: string | null;
    location: string | null;
  };
  interest: {
    primary_intent: string | null;
    specific_use_case: string | null;
    budget_mentioned: string | null;
    timeline: string | null;
    product_or_service?: string | null;
    requirements?: string[];
    budget?: string | null;
    location?: string | null;
  };
  conversation_analysis: {
    summary: string;
    key_objections: string[];
    buying_signals: string[];
    customer_sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' | 'MIXED';
    objections?: string[];
    questions?: string[];
  };
  sales: {
    recommended_next_action: string;
    follow_up_required: boolean;
    follow_up_notes: string;
  };
  analysis_status: 'COMPLETED' | 'FAILED' | 'REVIEW_REQUIRED';
  model_metadata?: {
    model: string;
    analyzed_at: string;
    version: string;
  };
}

export class AiLeadAnalysisService {
  private readonly CURRENT_VERSION = '1.0';

  /**
   * Main entry point: Analyzes a saved call transcript using Groq LLM
   * and persists structured lead intelligence against the organization, campaign, and lead.
   */
  async analyzeCallTranscript(
    callId: string,
    options: { force?: boolean } = {}
  ): Promise<{ success: boolean; analysis?: StructuredAiLeadAnalysis; error?: string }> {
    if (!callId) {
      return { success: false, error: 'Call ID is required' };
    }

    // 1. Fetch Call Record
    const callRes = await db.query(
      `SELECT * FROM public.call_records WHERE id = $1`,
      [callId]
    );

    if (callRes.rowCount === 0) {
      return { success: false, error: 'Call record not found' };
    }

    const call = callRes.rows[0];

    // Check Trigger Conditions
    if (!call.organization_id) {
      return { success: false, error: 'Call does not have an associated organization' };
    }

    // Idempotency check: don't re-analyze if already completed for this version unless forced
    if (!options.force) {
      const existingAnalysis = await db.query(
        `SELECT structured_output, status FROM public.transcript_lead_analyses 
         WHERE call_id = $1 AND analysis_version = $2 AND status = 'COMPLETED'`,
        [callId, this.CURRENT_VERSION]
      );

      if (existingAnalysis.rowCount && existingAnalysis.rowCount > 0) {
        return {
          success: true,
          analysis: existingAnalysis.rows[0].structured_output as StructuredAiLeadAnalysis,
        };
      }
    }

    const transcriptText = (call.transcript_text || '').trim();
    const hasSufficientTranscript = transcriptText.length >= 25;
    const isCompletedCall = call.status === 'COMPLETED' || call.status === 'CONNECTED';

    // 2. If call failed, unanswered, or transcript is empty/insufficient, mark as UNCLASSIFIED without hallucination
    if (!hasSufficientTranscript || !isCompletedCall) {
      const emptyAnalysis: StructuredAiLeadAnalysis = {
        schema_version: this.CURRENT_VERSION,
        call_id: call.id,
        organization_id: call.organization_id,
        campaign_id: call.campaign_id || null,
        lead_qualified: false,
        lead_temperature: 'UNCLASSIFIED',
        confidence: 0.0,
        customer: {
          name: call.recipient_name || null,
          phone: call.recipient_phone || null,
          email: null,
          company: null,
          location: null,
        },
        interest: {
          primary_intent: null,
          specific_use_case: null,
          budget_mentioned: null,
          timeline: null,
          product_or_service: null,
          requirements: [],
          budget: null,
          location: null,
        },
        conversation_analysis: {
          summary: !isCompletedCall
            ? `Call did not connect (Status: ${call.status}). No sales conversation occurred.`
            : 'Transcript is empty or insufficient to evaluate sales intent.',
          key_objections: [],
          buying_signals: [],
          customer_sentiment: 'NEUTRAL',
          objections: [],
          questions: [],
        },
        sales: {
          recommended_next_action: !isCompletedCall ? 'Retry outreach attempt' : 'Review call recording',
          follow_up_required: false,
          follow_up_notes: 'Unclassified: insufficient verbal data.',
        },
        analysis_status: 'COMPLETED',
        model_metadata: {
          model: 'rule-engine/empty-transcript',
          analyzed_at: new Date().toISOString(),
          version: this.CURRENT_VERSION,
        },
      };

      await this.persistAnalysis(call, emptyAnalysis);
      return { success: true, analysis: emptyAnalysis };
    }

    // 3. Format prompt and call Groq LLM
    try {
      const analysis = await this.executeGroqAnalysis(call, transcriptText);
      await this.persistAnalysis(call, analysis);
      return { success: true, analysis };
    } catch (err: any) {
      console.error(`[AiLeadAnalysisService] Groq analysis error for call ${callId}:`, err.message);

      // Record failure state in database
      await db.query(`
        INSERT INTO public.transcript_lead_analyses (
          call_id, organization_id, campaign_id, lead_id, analysis_version,
          lead_temperature, status, error_message, updated_at
        ) VALUES ($1, $2, $3, $4, $5, 'UNCLASSIFIED', 'FAILED', $6, NOW())
        ON CONFLICT (call_id, analysis_version) DO UPDATE SET
          status = 'FAILED',
          error_message = EXCLUDED.error_message,
          updated_at = NOW()
      `, [call.id, call.organization_id, call.campaign_id, call.lead_id, this.CURRENT_VERSION, err.message]);

      return { success: false, error: err.message };
    }
  }

  /**
   * Calls Groq chat completion with JSON mode and bounded retry.
   */
  private async executeGroqAnalysis(call: any, transcript: string): Promise<StructuredAiLeadAnalysis> {
    const systemPrompt = `You are the India Calling Enterprise Sales Intelligence & Lead Qualification Engine.
Analyze the provided telephone call transcript between an AI voice representative and a customer.
Extract structured sales intelligence in strictly valid JSON format conforming to the exact schema provided below.

RULES:
1. ONLY extract information explicitly stated in the conversation. Never hallucinate or assume customer details.
2. If an attribute (name, email, company, budget, location) was not spoken, return null.
3. Classify lead_temperature strictly into one of:
   - "HOT": Strong buying intent, clear interest in proceeding, demo/pricing requested, high-priority follow-up.
   - "WARM": Demonstrates positive interest, requests more information, open to follow-up, buying decision not yet final.
   - "COLD": Shows low or no interest, explicitly rejects offer, unqualified, wrong number, or asks not to be contacted.
   - "UNCLASSIFIED": Incomplete dialogue, hung up immediately, or intent cannot be reasonably determined.
4. Output must be a single, valid JSON object matching this schema:
{
  "schema_version": "1.0",
  "call_id": "${call.id}",
  "organization_id": "${call.organization_id}",
  "campaign_id": ${call.campaign_id ? `"${call.campaign_id}"` : 'null'},
  "lead_qualified": true/false,
  "lead_temperature": "HOT" | "WARM" | "COLD" | "UNCLASSIFIED",
  "confidence": 0.00 to 1.00,
  "customer": {
    "name": string or null,
    "phone": string or null,
    "email": string or null,
    "company": string or null
  },
  "interest": {
    "product_or_service": string or null,
    "requirements": string[],
    "budget": string or null,
    "location": string or null,
    "timeline": string or null
  },
  "conversation_analysis": {
    "summary": "concise 2-3 sentence overview",
    "buying_signals": string[],
    "objections": string[],
    "questions": string[]
  },
  "sales": {
    "recommended_next_action": "clear actionable next step",
    "follow_up_required": true/false,
    "follow_up_notes": "guidance for sales representative"
  },
  "analysis_status": "COMPLETED"
}`;

    const userPrompt = `CALL CONTEXT:
Call ID: ${call.id}
Recipient Phone: ${call.recipient_phone || 'Unknown'}
Call Duration: ${call.duration_seconds || 0} seconds
Call Termination: ${call.termination_reason || 'Normal'}

TRANSCRIPT:
${transcript}`;

    let parsed: any = null;
    let attempts = 0;
    const maxAttempts = 2;

    while (attempts < maxAttempts && !parsed) {
      attempts++;
      try {
        const result = await groqService.chatCompletion({
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          jsonMode: true,
          temperature: 0.1, // low temperature for deterministic structured extraction
        });

        if (!result.content) {
          throw new Error('Groq returned empty response');
        }

        parsed = JSON.parse(result.content.trim());
      } catch (parseErr: any) {
        if (attempts >= maxAttempts) {
          throw new Error(`Failed to obtain valid JSON from Groq: ${parseErr.message}`);
        }
      }
    }

    // Validate and sanitize parsed output
    const validTemperatures: LeadTemperature[] = ['HOT', 'WARM', 'COLD', 'UNCLASSIFIED'];
    let temp: LeadTemperature = (parsed.lead_temperature || '').toUpperCase();
    if (!validTemperatures.includes(temp)) {
      temp = 'UNCLASSIFIED';
    }

    const confidence = typeof parsed.confidence === 'number'
      ? Math.max(0, Math.min(1, parsed.confidence))
      : (temp === 'HOT' ? 0.90 : temp === 'WARM' ? 0.75 : temp === 'COLD' ? 0.85 : 0.40);

    return {
      schema_version: this.CURRENT_VERSION,
      call_id: call.id,
      organization_id: call.organization_id,
      campaign_id: call.campaign_id || null,
      lead_qualified: Boolean(parsed.lead_qualified ?? (temp === 'HOT' || temp === 'WARM')),
      lead_temperature: temp,
      confidence: parseFloat(confidence.toFixed(2)),
      customer: {
        name: parsed.customer?.name || null,
        phone: parsed.customer?.phone || call.recipient_phone || null,
        email: parsed.customer?.email || null,
        company: parsed.customer?.company || null,
        location: parsed.customer?.location || parsed.interest?.location || null,
      },
      interest: {
        primary_intent: parsed.interest?.primary_intent || parsed.interest?.product_or_service || null,
        specific_use_case: parsed.interest?.specific_use_case || (Array.isArray(parsed.interest?.requirements) ? parsed.interest.requirements.join(', ') : null),
        budget_mentioned: parsed.interest?.budget_mentioned || parsed.interest?.budget || null,
        timeline: parsed.interest?.timeline || null,
        product_or_service: parsed.interest?.product_or_service || parsed.interest?.primary_intent || null,
        requirements: Array.isArray(parsed.interest?.requirements) ? parsed.interest.requirements : [],
        budget: parsed.interest?.budget || parsed.interest?.budget_mentioned || null,
        location: parsed.interest?.location || parsed.customer?.location || null,
      },
      conversation_analysis: {
        summary: parsed.conversation_analysis?.summary || 'Call conversation analyzed.',
        key_objections: Array.isArray(parsed.conversation_analysis?.key_objections)
          ? parsed.conversation_analysis.key_objections
          : Array.isArray(parsed.conversation_analysis?.objections)
            ? parsed.conversation_analysis.objections
            : [],
        buying_signals: Array.isArray(parsed.conversation_analysis?.buying_signals) ? parsed.conversation_analysis.buying_signals : [],
        customer_sentiment: ['POSITIVE', 'NEUTRAL', 'NEGATIVE', 'MIXED'].includes(parsed.conversation_analysis?.customer_sentiment)
          ? parsed.conversation_analysis.customer_sentiment
          : (temp === 'HOT' ? 'POSITIVE' : temp === 'COLD' ? 'NEGATIVE' : 'NEUTRAL'),
        objections: Array.isArray(parsed.conversation_analysis?.objections)
          ? parsed.conversation_analysis.objections
          : Array.isArray(parsed.conversation_analysis?.key_objections)
            ? parsed.conversation_analysis.key_objections
            : [],
        questions: Array.isArray(parsed.conversation_analysis?.questions) ? parsed.conversation_analysis.questions : [],
      },
      sales: {
        recommended_next_action: parsed.sales?.recommended_next_action || (temp === 'HOT' ? 'Immediate callback by sales representative' : 'Standard nurture sequence'),
        follow_up_required: Boolean(parsed.sales?.follow_up_required ?? (temp === 'HOT' || temp === 'WARM')),
        follow_up_notes: parsed.sales?.follow_up_notes || '',
      },
      analysis_status: 'COMPLETED',
      model_metadata: {
        model: 'groq/openai/gpt-oss-20b',
        analyzed_at: new Date().toISOString(),
        version: this.CURRENT_VERSION,
      },
    };
  }

  /**
   * Persists analysis into transcript_lead_analyses and syncs to public.leads idempotently.
   */
  private async persistAnalysis(call: any, analysis: StructuredAiLeadAnalysis): Promise<void> {
    const phone = analysis.customer.phone || call.recipient_phone;
    const name = analysis.customer.name || call.recipient_name || 'Prospect';

    let leadId = call.lead_id;

    // 1. Link or provision lead record for this campaign & organization
    if (!leadId && phone) {
      // Check if lead already exists in this campaign
      if (call.campaign_id) {
        const campLead = await db.query(
          `SELECT id FROM public.leads WHERE campaign_id = $1 AND phone_e164 = $2 LIMIT 1`,
          [call.campaign_id, phone]
        );
        if (campLead.rowCount && campLead.rowCount > 0) {
          leadId = campLead.rows[0].id;
        }
      }

      // Check if lead exists in organization
      if (!leadId) {
        const orgLead = await db.query(
          `SELECT id, campaign_id FROM public.leads WHERE organization_id = $1 AND phone_e164 = $2 LIMIT 1`,
          [call.organization_id, phone]
        );
        if (orgLead.rowCount && orgLead.rowCount > 0) {
          leadId = orgLead.rows[0].id;
          // Associate with campaign if currently unassigned
          if (!orgLead.rows[0].campaign_id && call.campaign_id) {
            await db.query(
              `UPDATE public.leads SET campaign_id = $1, updated_at = NOW() WHERE id = $2`,
              [call.campaign_id, leadId]
            );
          }
        }
      }

      // If still no lead exists, create a new campaign lead
      if (!leadId) {
        leadId = `lead_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        await db.query(
          `INSERT INTO public.leads (
            id, organization_id, campaign_id, full_name, phone_e164, email,
            status, lead_temperature, ai_confidence, company, location,
            recommended_next_action, follow_up_required, follow_up_status,
            ai_analysis, last_analyzed_call_id, ai_analysis_status, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'PENDING', $14, $15, 'COMPLETED', NOW(), NOW())`,
          [
            leadId,
            call.organization_id,
            call.campaign_id || null,
            name,
            phone,
            analysis.customer.email,
            analysis.lead_qualified ? 'QUALIFIED' : (analysis.lead_temperature === 'COLD' ? 'NOT_INTERESTED' : 'CONTACTED'),
            analysis.lead_temperature,
            analysis.confidence,
            analysis.customer.company,
            analysis.interest.location,
            analysis.sales.recommended_next_action,
            analysis.sales.follow_up_required,
            JSON.stringify(analysis),
            call.id,
          ]
        );
      }
    }

    // 2. If lead already existed, update its AI intelligence fields
    if (leadId) {
      await db.query(
        `UPDATE public.leads SET
          full_name = CASE WHEN full_name = 'Prospect' AND $1::text <> 'Prospect' THEN $1::text ELSE full_name END,
          email = COALESCE($2::text, email),
          company = COALESCE($3::text, company),
          location = COALESCE($4::text, location),
          lead_temperature = $5::varchar,
          ai_confidence = $6::numeric,
          qualification_status = CASE WHEN $5::varchar IN ('HOT', 'WARM', 'COLD') THEN $5::varchar ELSE 'UNQUALIFIED' END,
          status = CASE 
            WHEN $5::varchar = 'HOT' THEN 'QUALIFIED' 
            WHEN $5::varchar = 'WARM' THEN 'INTERESTED' 
            WHEN $5::varchar = 'COLD' THEN 'NOT_INTERESTED' 
            ELSE status 
          END,
          recommended_next_action = $7::text,
          follow_up_required = $8::boolean,
          ai_analysis = $9::jsonb,
          last_analyzed_call_id = $10::text,
          ai_analysis_status = 'COMPLETED',
          updated_at = NOW()
        WHERE id = $11::text`,
        [
          name,
          analysis.customer.email,
          analysis.customer.company,
          analysis.interest.location,
          analysis.lead_temperature,
          analysis.confidence,
          analysis.sales.recommended_next_action,
          analysis.sales.follow_up_required,
          JSON.stringify(analysis),
          call.id,
          leadId,
        ]
      );

      // Link call_records to this lead_id if unset
      if (!call.lead_id) {
        await db.query(`UPDATE public.call_records SET lead_id = $1 WHERE id = $2`, [leadId, call.id]);
      }
    }

    // 3. Upsert into transcript_lead_analyses
    await db.query(
      `INSERT INTO public.transcript_lead_analyses (
        call_id, organization_id, campaign_id, lead_id, analysis_version,
        lead_qualified, lead_temperature, confidence, customer, interest,
        conversation_analysis, sales, structured_output, status, analyzed_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'COMPLETED', NOW(), NOW())
      ON CONFLICT (call_id, analysis_version) DO UPDATE SET
        lead_id = EXCLUDED.lead_id,
        lead_qualified = EXCLUDED.lead_qualified,
        lead_temperature = EXCLUDED.lead_temperature,
        confidence = EXCLUDED.confidence,
        customer = EXCLUDED.customer,
        interest = EXCLUDED.interest,
        conversation_analysis = EXCLUDED.conversation_analysis,
        sales = EXCLUDED.sales,
        structured_output = EXCLUDED.structured_output,
        status = 'COMPLETED',
        analyzed_at = NOW(),
        updated_at = NOW()`,
      [
        call.id,
        call.organization_id,
        call.campaign_id || null,
        leadId || null,
        analysis.schema_version,
        analysis.lead_qualified,
        analysis.lead_temperature,
        analysis.confidence,
        JSON.stringify(analysis.customer),
        JSON.stringify(analysis.interest),
        JSON.stringify(analysis.conversation_analysis),
        JSON.stringify(analysis.sales),
        JSON.stringify(analysis),
      ]
    );
  }

  /**
   * Manually corrects a lead's temperature while retaining strict audit history.
   */
  async updateLeadTemperature(
    leadId: string,
    organizationId: string,
    newTemperature: LeadTemperature,
    reason: string,
    actorUserId: string
  ): Promise<any> {
    const leadRes = await db.query(
      `SELECT id, lead_temperature FROM public.leads WHERE id = $1 AND organization_id = $2`,
      [leadId, organizationId]
    );

    if (leadRes.rowCount === 0) {
      throw new Error('Lead not found or unauthorized');
    }

    const previousTemp = leadRes.rows[0].lead_temperature || 'UNCLASSIFIED';

    // 1. Audit log entry
    const auditRes = await db.query(
      `INSERT INTO public.lead_temperature_audits (
        lead_id, organization_id, previous_temperature, new_temperature, reason, actor_user_id
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *`,
      [leadId, organizationId, previousTemp, newTemperature, reason || 'Manual user adjustment', actorUserId]
    );

    // 2. Update lead
    const updatedRes = await db.query(
      `UPDATE public.leads SET
        lead_temperature = $1::varchar,
        qualification_status = CASE WHEN $1::varchar IN ('HOT', 'WARM', 'COLD') THEN $1::varchar ELSE 'UNQUALIFIED' END,
        status = CASE 
          WHEN $1::varchar = 'HOT' THEN 'QUALIFIED' 
          WHEN $1::varchar = 'WARM' THEN 'INTERESTED' 
          WHEN $1::varchar = 'COLD' THEN 'NOT_INTERESTED' 
          ELSE status 
        END,
        updated_at = NOW()
      WHERE id = $2 AND organization_id = $3
      RETURNING *`,
      [newTemperature, leadId, organizationId]
    );

    return {
      success: true,
      lead: updatedRes.rows[0],
      audit: auditRes.rows[0],
    };
  }
}

export const aiLeadAnalysisService = new AiLeadAnalysisService();
